---------------------------- MODULE MCSellReservation ----------------------------
\* The model checked by check.sh: 3 shares, two 2-share sells (only one fits
\* until a fill or cancel frees shares), a 1-share and a 2-share crossing buy.
EXTENDS SellReservation

MCQty == (1 :> 2) @@ (2 :> 2)
MCTakerQty == (1 :> 1) @@ (2 :> 2)
=============================================================================
