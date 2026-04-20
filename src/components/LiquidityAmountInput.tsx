// src/components/liquidity-amount-input.tsx

import React, { useState } from "react"

const LiquidityAmountInput = ({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) => {
  const [amount, setAmount] = useState(value)

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setAmount(event.target.value)
    onChange(event.target.value)
  }

  return (
    <div>
      <label htmlFor="liquidity-amount">Liquidity Amount</label>
      <input
        id="liquidity-amount"
        type="number"
        value={amount}
        onChange={handleChange}
        placeholder="Enter amount"
      />
    </div>
  )
}

export default LiquidityAmountInput
