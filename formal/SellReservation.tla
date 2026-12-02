------------------------------ MODULE SellReservation ------------------------------
(***************************************************************************)
(* One user's sell orders on MINI, from the HTTP handler through Postgres   *)
(* (READ COMMITTED) to the matching engine and back, racing against other  *)
(* users' buys that fill them and against the user's own cancels.          *)
(*                                                                         *)
(* Property: the exchange never holds or executes more of the user's       *)
(* shares than the user owns (NoOversell).                                 *)
(*                                                                         *)
(* Every action names the code it models. One action = one SQL statement,  *)
(* one engine request, or one lock step, unless its comment says why       *)
(* merging is exact.                                                        *)
(***************************************************************************)
EXTENDS Naturals, Sequences, TLC

CONSTANTS
    Seed,        \* shares the user owns up front (a committed seed buy trade)
    Orders,      \* the user's sell order ids, in submission order
    Qty,         \* [Orders -> shares] each sell's quantity
    Takers,      \* other users' buys that cross the user's resting sells
    TakerQty,    \* [Takers -> shares]
    LoseAnswers  \* TRUE: an engine round trip may time out (orders.go:74, :102)

ASSUME Seed \in Nat /\ \A o \in Orders : Qty[o] > 0 /\ \A t \in Takers : TakerQty[t] > 0

P(o) == <<"place", o>>     \* PlaceOrder goroutine for sell o
C(o) == <<"cancel", o>>    \* CancelOrder goroutine for sell o
T(t) == <<"taker", t>>     \* PlaceOrder goroutine of another user's crossing buy
Procs == {P(o) : o \in Orders} \cup {C(o) : o \in Orders} \cup {T(t) : t \in Takers}
Nobody == <<"nobody", 0>>

NoRow == [st |-> "none", filled |-> 0, canceled |-> 0]

VARIABLES
    pc,          \* [Procs -> step]
    acct,        \* holder of the user's accounts row lock (FOR UPDATE / UPDATE), or Nobody
    applyMu,     \* holder of Service.applyMu, or Nobody
    dbOrd,       \* committed orders rows: [Orders -> [st, filled, canceled]]
    dbSold,      \* committed sum of the user's sell trades (position = Seed - dbSold)
    pendRow,     \* the apply tx's uncommitted orders rows (one apply tx at a time: applyMu)
    pendTouched, \* which rows the apply tx updated
    pendSold,    \* the apply tx's uncommitted sell trades for the user
    posRead,     \* [Orders -> Nat] what reserveAndRecord read from GetPosition
    resRead,     \* [Orders -> Nat] what reserveAndRecord read from GetReservedShares
    eBook,       \* engine: [Orders -> shares resting on the book]
    eQueue,      \* engine: the user's sells in arrival order (FIFO at one price level)
    eSold,       \* engine: shares of the user's sells it has matched
    placeFill,   \* [Orders -> shares] matched immediately when the sell arrived
    takerFills,  \* [Takers -> Seq(<<order, shares>>)] the maker fills a buy got
    fillIdx,     \* [Takers -> index] next fill applyFill handles
    removed      \* [Orders -> shares] EvCanceled's Qty

vars == <<pc, acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold,
          posRead, resRead, eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

-----------------------------------------------------------------------------
(* Helpers mirroring the SQL in sql/queries/orders.sql and trades.sql. *)

RECURSIVE SumOpen(_, _)
SumOpen(rows, S) ==
    IF S = {} THEN 0
    ELSE LET o == CHOOSE x \in S : TRUE
         IN (IF rows[o].st = "open" THEN Qty[o] - rows[o].filled - rows[o].canceled ELSE 0)
            + SumOpen(rows, S \ {o})

\* GetReservedShares: remaining qty of the user's open sells.
Reserved(rows) == SumOpen(rows, Orders)

\* FillOrder: right-hand columns are the pre-update values.
FillRow(r, o, n) ==
    [r EXCEPT !.filled = r.filled + n,
              !.st = IF r.filled + n + r.canceled < Qty[o] THEN r.st
                     ELSE IF r.canceled > 0 THEN "canceled" ELSE "filled"]

\* CancelOrder
CancelRow(r, o, n) ==
    [r EXCEPT !.canceled = r.canceled + n,
              !.st = IF r.filled + r.canceled + n < Qty[o] THEN r.st ELSE "canceled"]

\* The row as the apply tx sees it: its own writes, else the committed row.
Cur(o) == IF o \in pendTouched THEN pendRow[o] ELSE dbOrd[o]

\* Engine FIFO matching of a crossing buy against the user's resting sells.
RECURSIVE Match(_, _, _)
Match(queue, book, want) ==
    IF queue = <<>> \/ want = 0 THEN <<>>
    ELSE LET o == Head(queue)
             n == IF book[o] < want THEN book[o] ELSE want
         IN IF n = 0 THEN Match(Tail(queue), book, want)
            ELSE <<<<o, n>>>> \o Match(Tail(queue), [book EXCEPT ![o] = book[o] - n], want - n)

RECURSIVE Total(_)
Total(fills) == IF fills = <<>> THEN 0 ELSE Head(fills)[2] + Total(Tail(fills))

RECURSIVE ApplyToBook(_, _)
ApplyToBook(book, fills) ==
    IF fills = <<>> THEN book
    ELSE ApplyToBook([book EXCEPT ![Head(fills)[1]] = @ - Head(fills)[2]], Tail(fills))

-----------------------------------------------------------------------------
Init ==
    /\ pc = [p \in Procs |->
                CASE p[1] = "place"  -> "lock"
                  [] p[1] = "cancel" -> "read"
                  [] p[1] = "taker"  -> "submit"]
    /\ acct = Nobody
    /\ applyMu = Nobody
    /\ dbOrd = [o \in Orders |-> NoRow]
    /\ dbSold = 0
    /\ pendRow = [o \in Orders |-> NoRow]
    /\ pendTouched = {}
    /\ pendSold = 0
    /\ posRead = [o \in Orders |-> 0]
    /\ resRead = [o \in Orders |-> 0]
    /\ eBook = [o \in Orders |-> 0]
    /\ eQueue = <<>>
    /\ eSold = 0
    /\ placeFill = [o \in Orders |-> 0]
    /\ takerFills = [t \in Takers |-> <<>>]
    /\ fillIdx = [t \in Takers |-> 1]
    /\ removed = [o \in Orders |-> 0]

Goto(p, step) == pc' = [pc EXCEPT ![p] = step]

-----------------------------------------------------------------------------
(* PlaceOrder for the user's sell o: reserveAndRecord, then Submit, then applyAnswer. *)

\* orders.go:166,173  BeginTx; LockAccount (SELECT ... FOR UPDATE)
LockAccount(o) ==
    /\ pc[P(o)] = "lock" /\ acct = Nobody
    /\ acct' = P(o)
    /\ Goto(P(o), "position")
    /\ UNCHANGED <<applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:186  GetPosition: its own statement, sees what is committed now
ReadPosition(o) ==
    /\ pc[P(o)] = "position"
    /\ posRead' = [posRead EXCEPT ![o] = Seed - dbSold]
    /\ Goto(P(o), "reserved")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:194  GetReservedShares: a separate statement, a fresh snapshot
ReadReserved(o) ==
    /\ pc[P(o)] = "reserved"
    /\ resRead' = [resRead EXCEPT ![o] = Reserved(dbOrd)]
    /\ Goto(P(o), "check")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:198-200  not enough free shares: ErrInsufficientShares, tx rolls back
RefuseSell(o) ==
    /\ pc[P(o)] = "check"
    /\ posRead[o] - resRead[o] < Qty[o]
    /\ acct' = Nobody
    /\ Goto(P(o), "refused")
    /\ UNCHANGED <<applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:203-216  CreateOrder + Commit. The new row is invisible until the
\* commit and the insert takes no lock anyone waits on, so one step is exact.
CreateAndCommit(o) ==
    /\ pc[P(o)] = "check"
    /\ posRead[o] - resRead[o] >= Qty[o]
    /\ dbOrd' = [dbOrd EXCEPT ![o] = [st |-> "open", filled |-> 0, canceled |-> 0]]
    /\ acct' = Nobody
    /\ Goto(P(o), "submit")
    /\ UNCHANGED <<applyMu, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:73  client.Submit; the engine matches f shares against resting
\* bids right away (book.hpp) and rests the rest.
EngineAcceptsSell(o, f, next) ==
    /\ eSold' = eSold + f
    /\ eBook' = [eBook EXCEPT ![o] = Qty[o] - f]
    /\ eQueue' = Append(eQueue, o)
    /\ placeFill' = [placeFill EXCEPT ![o] = f]
    /\ Goto(P(o), next)

SubmitSell(o) ==
    /\ pc[P(o)] = "submit"
    /\ \E f \in 0..Qty[o] : EngineAcceptsSell(o, f, "apply")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   takerFills, fillIdx, removed>>

\* orders.go:74-76  Submit times out: the order stays open in Postgres (known gap).
\* The engine may or may not have taken it.
SubmitSellLost(o) ==
    /\ LoseAnswers
    /\ pc[P(o)] = "submit"
    /\ \/ \E f \in 0..Qty[o] : EngineAcceptsSell(o, f, "lost")
       \/ /\ Goto(P(o), "lost")
          /\ UNCHANGED <<eSold, eBook, eQueue, placeFill>>
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   takerFills, fillIdx, removed>>

\* orders.go:225-228  applyMu.Lock; BeginTx
PlaceApplyBegin(o) ==
    /\ pc[P(o)] = "apply" /\ applyMu = Nobody
    /\ applyMu' = P(o)
    /\ Goto(P(o), IF placeFill[o] > 0 THEN "fill" ELSE "commit")
    /\ UNCHANGED <<acct, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:285-297  FillOrder + CreateTrade for the user's (taker) side.
\* Both are invisible to others until commit, so one step is exact.
PlaceFill(o) ==
    /\ pc[P(o)] = "fill"
    /\ pendRow' = [pendRow EXCEPT ![o] = FillRow(Cur(o), o, placeFill[o])]
    /\ pendTouched' = pendTouched \cup {o}
    /\ pendSold' = pendSold + placeFill[o]
    /\ Goto(P(o), "credit")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:300,304-305  Credit the seller fill.Price * shares (> 0): an UPDATE
\* of the user's accounts row, which waits for its row lock.
PlaceCredit(o) ==
    /\ pc[P(o)] = "credit"
    /\ acct \in {Nobody, P(o)}
    /\ acct' = P(o)
    /\ Goto(P(o), "commit")
    /\ UNCHANGED <<applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

-----------------------------------------------------------------------------
(* Another user's crossing buy: its PlaceOrder's Submit and applyAnswer,     *)
(* which write the user's maker fills.                                       *)

EngineMatchesBuy(t) ==
    LET fills == Match(eQueue, eBook, TakerQty[t])
    IN /\ takerFills' = [takerFills EXCEPT ![t] = fills]
       /\ eSold' = eSold + Total(fills)
       /\ eBook' = ApplyToBook(eBook, fills)

\* orders.go:73  client.Submit of the buy; book.hpp matches it FIFO
SubmitBuy(t) ==
    /\ pc[T(t)] = "submit"
    /\ EngineMatchesBuy(t)
    /\ Goto(T(t), "apply")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eQueue, placeFill, fillIdx, removed>>

\* orders.go:74-76  the buy's answer is lost after the engine matched it
SubmitBuyLost(t) ==
    /\ LoseAnswers
    /\ pc[T(t)] = "submit"
    /\ EngineMatchesBuy(t)
    /\ Goto(T(t), "lost")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eQueue, placeFill, fillIdx, removed>>

\* orders.go:225-228
TakerApplyBegin(t) ==
    /\ pc[T(t)] = "apply" /\ applyMu = Nobody
    /\ applyMu' = T(t)
    /\ Goto(T(t), IF takerFills[t] = <<>> THEN "commit" ELSE "fill")
    /\ UNCHANGED <<acct, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:284-297  the maker iteration: FillOrder + CreateTrade for the user's sell
TakerFill(t) ==
    /\ pc[T(t)] = "fill"
    /\ LET o == takerFills[t][fillIdx[t]][1]
           n == takerFills[t][fillIdx[t]][2]
       IN /\ pendRow' = [pendRow EXCEPT ![o] = FillRow(Cur(o), o, n)]
          /\ pendTouched' = pendTouched \cup {o}
          /\ pendSold' = pendSold + n
    /\ Goto(T(t), "credit")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:300,304-305  Credit the seller (the user): waits for the account row lock
TakerCredit(t) ==
    /\ pc[T(t)] = "credit"
    /\ acct \in {Nobody, T(t)}
    /\ acct' = T(t)
    /\ fillIdx' = [fillIdx EXCEPT ![t] = @ + 1]
    /\ Goto(T(t), IF fillIdx[t] < Len(takerFills[t]) THEN "fill" ELSE "commit")
    /\ UNCHANGED <<applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, removed>>

-----------------------------------------------------------------------------
(* CancelOrder for the user's sell o. *)

\* orders.go:83-92  GetOrder outside any tx; only an open order goes on
ReadOrder(o) ==
    /\ pc[C(o)] = "read"
    /\ Goto(C(o), IF dbOrd[o].st = "open" THEN "engine" ELSE "refused")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:101-109  client.Cancel; book.hpp:126-128 answers EvCanceled with
\* the removed qty, or EvRejected when nothing rests (ErrOrderNotOpen).
CancelInEngine(o) ==
    /\ pc[C(o)] = "engine"
    /\ IF eBook[o] > 0
       THEN /\ removed' = [removed EXCEPT ![o] = eBook[o]]
            /\ eBook' = [eBook EXCEPT ![o] = 0]
            /\ Goto(C(o), "apply")
       ELSE /\ Goto(C(o), "refused")
            /\ UNCHANGED <<removed, eBook>>
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eQueue, eSold, placeFill, takerFills, fillIdx>>

\* orders.go:102-104  the cancel's answer is lost after the engine removed the order
CancelLost(o) ==
    /\ LoseAnswers
    /\ pc[C(o)] = "engine"
    /\ eBook' = [eBook EXCEPT ![o] = 0]
    /\ Goto(C(o), "lost")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:111-113
CancelApplyBegin(o) ==
    /\ pc[C(o)] = "apply" /\ applyMu = Nobody
    /\ applyMu' = C(o)
    /\ Goto(C(o), "row")
    /\ UNCHANGED <<acct, dbOrd, dbSold, pendRow, pendTouched, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* orders.go:120  CancelOrder row update; a sell has no refund (orders.go:124)
CancelRowUpdate(o) ==
    /\ pc[C(o)] = "row"
    /\ pendRow' = [pendRow EXCEPT ![o] = CancelRow(Cur(o), o, removed[o])]
    /\ pendTouched' = pendTouched \cup {o}
    /\ Goto(C(o), "commit")
    /\ UNCHANGED <<acct, applyMu, dbOrd, dbSold, pendSold, posRead, resRead,
                   eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

-----------------------------------------------------------------------------
\* orders.go:130 / :269  Commit: the tx's rows and trades become visible, its
\* row locks go, then applyMu.Unlock.
Commit(p) ==
    /\ pc[p] = "commit" /\ applyMu = p
    /\ dbOrd' = [o \in Orders |-> IF o \in pendTouched THEN pendRow[o] ELSE dbOrd[o]]
    /\ dbSold' = dbSold + pendSold
    /\ pendRow' = [o \in Orders |-> NoRow]
    /\ pendTouched' = {}
    /\ pendSold' = 0
    /\ acct' = IF acct = p THEN Nobody ELSE acct
    /\ applyMu' = Nobody
    /\ Goto(p, "done")
    /\ UNCHANGED <<posRead, resRead, eBook, eQueue, eSold, placeFill, takerFills, fillIdx, removed>>

\* Every goroutine has returned.
Finished ==
    /\ \A p \in Procs : pc[p] \in {"done", "refused", "lost"}
    /\ UNCHANGED vars

Next ==
    \/ \E o \in Orders :
        \/ LockAccount(o) \/ ReadPosition(o) \/ ReadReserved(o) \/ RefuseSell(o)
        \/ CreateAndCommit(o) \/ SubmitSell(o) \/ SubmitSellLost(o)
        \/ PlaceApplyBegin(o) \/ PlaceFill(o) \/ PlaceCredit(o)
        \/ ReadOrder(o) \/ CancelInEngine(o) \/ CancelLost(o)
        \/ CancelApplyBegin(o) \/ CancelRowUpdate(o)
    \/ \E t \in Takers :
        \/ SubmitBuy(t) \/ SubmitBuyLost(t) \/ TakerApplyBegin(t) \/ TakerFill(t) \/ TakerCredit(t)
    \/ \E p \in Procs : Commit(p)
    \/ Finished

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
(* Properties *)

\* The harm: the exchange matches or rests more of the user's shares than the
\* user owns, so a buyer gets shares that don't exist.
OnBook == LET R[S \in SUBSET Orders] ==
                IF S = {} THEN 0
                ELSE LET o == CHOOSE x \in S : TRUE IN eBook[o] + R[S \ {o}]
          IN R[Orders]
NoOversell == eSold + OnBook <= Seed

\* Postgres's CHECK (filled + canceled <= qty) never fails, so no fill or cancel
\* transaction aborts on it and loses an engine answer.
RowsWithinQty == \A o \in Orders : dbOrd[o].filled + dbOrd[o].canceled <= Qty[o]

\* Postgres never shows a negative position.
PositionNonNegative == dbSold <= Seed

=============================================================================
