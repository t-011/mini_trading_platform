package backtest

import "fmt"

type StrategySpec struct {
	Kind       string
	Fast       int     `json:",omitempty"`
	Slow       int     `json:",omitempty"`
	Period     int     `json:",omitempty"`
	Oversold   float64 `json:",omitempty"`
	Overbought float64 `json:",omitempty"`
}

type Strategy interface {
	Positions(closes []int64) []bool
}

func (spec StrategySpec) Strategy() (Strategy, error) {
	switch spec.Kind {
	case "buy_and_hold":
		return buyAndHold{}, nil
	case "sma_cross":
		if spec.Fast < 1 || spec.Slow <= spec.Fast {
			return nil, fmt.Errorf("%w: sma_cross needs 1 <= Fast < Slow", ErrBadStrategy)
		}
		return smaCross{fast: spec.Fast, slow: spec.Slow}, nil
	case "rsi":
		if spec.Period < 2 || spec.Oversold <= 0 || spec.Overbought >= 100 || spec.Oversold >= spec.Overbought {
			return nil, fmt.Errorf("%w: rsi needs Period >= 2 and 0 < Oversold < Overbought < 100", ErrBadStrategy)
		}
		return rsi{period: spec.Period, oversold: spec.Oversold, overbought: spec.Overbought}, nil
	default:
		return nil, fmt.Errorf("%w: Kind must be buy_and_hold, sma_cross or rsi", ErrBadStrategy)
	}
}

type buyAndHold struct{}

func (buyAndHold) Positions(closes []int64) []bool {
	long := make([]bool, len(closes))
	for i := range long {
		long[i] = true
	}
	return long
}

type smaCross struct {
	fast, slow int
}

func (s smaCross) Positions(closes []int64) []bool {
	long := make([]bool, len(closes))
	fast, slow := movingAverage(closes, s.fast), movingAverage(closes, s.slow)
	holding := false
	for i := s.slow; i < len(closes); i++ {
		before, now := fast[i-1]-slow[i-1], fast[i]-slow[i]
		if before <= 0 && now > 0 {
			holding = true
		} else if before >= 0 && now < 0 {
			holding = false
		}
		long[i] = holding
	}
	return long
}

func movingAverage(closes []int64, window int) []float64 {
	averages := make([]float64, len(closes))
	var sum int64
	for i, close := range closes {
		sum += close
		if i >= window {
			sum -= closes[i-window]
		}
		if i >= window-1 {
			averages[i] = float64(sum) / float64(window)
		}
	}
	return averages
}

type rsi struct {
	period               int
	oversold, overbought float64
}

func (s rsi) Positions(closes []int64) []bool {
	long := make([]bool, len(closes))
	strength := relativeStrength(closes, s.period)
	holding := false
	for i := s.period; i < len(closes); i++ {
		if strength[i] < s.oversold {
			holding = true
		} else if strength[i] > s.overbought {
			holding = false
		}
		long[i] = holding
	}
	return long
}

func relativeStrength(closes []int64, period int) []float64 {
	strength := make([]float64, len(closes))
	var avgGain, avgLoss float64
	for i := 1; i < len(closes); i++ {
		change := float64(closes[i] - closes[i-1])
		gain, loss := max(change, 0), max(-change, 0)
		if i <= period {
			avgGain += gain / float64(period)
			avgLoss += loss / float64(period)
		} else {
			avgGain = (avgGain*float64(period-1) + gain) / float64(period)
			avgLoss = (avgLoss*float64(period-1) + loss) / float64(period)
		}
		if i >= period {
			strength[i] = 100
			if avgLoss > 0 {
				strength[i] = 100 - 100/(1+avgGain/avgLoss)
			}
		}
	}
	return strength
}
