export function formatPlanPrice(price: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
    }).format(price)
  } catch (error) {
    if (error instanceof RangeError) return `${currency} ${price.toFixed(2)}`
    throw error
  }
}
