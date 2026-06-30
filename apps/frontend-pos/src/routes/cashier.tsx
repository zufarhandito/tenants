import { type CartLine, cartTotal, formatIDR, type Product } from '@backsite/shared'
import { Navigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useSession } from '../lib/auth-client'

// Static catalog for now — swap for a backend RPC route (e.g. client.products.$get()) later.
const CATALOG: Product[] = [
  { id: 1, name: 'Espresso', price: 18000, category: 'Coffee' },
  { id: 2, name: 'Cappuccino', price: 28000, category: 'Coffee' },
  { id: 3, name: 'Caffe Latte', price: 30000, category: 'Coffee' },
  { id: 4, name: 'Matcha Latte', price: 32000, category: 'Non-coffee' },
  { id: 5, name: 'Croissant', price: 25000, category: 'Pastry' },
  { id: 6, name: 'Chocolate Muffin', price: 22000, category: 'Pastry' },
]

function Register() {
  const [lines, setLines] = useState<CartLine[]>([])

  const total = useMemo(() => cartTotal(lines), [lines])

  function addProduct(product: Product) {
    setLines((prev) => {
      const existing = prev.find((line) => line.product.id === product.id)
      if (existing) {
        return prev.map((line) =>
          line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line,
        )
      }
      return [...prev, { product, quantity: 1 }]
    })
  }

  function changeQty(productId: number, delta: number) {
    setLines((prev) =>
      prev
        .map((line) =>
          line.product.id === productId ? { ...line, quantity: line.quantity + delta } : line,
        )
        .filter((line) => line.quantity > 0),
    )
  }

  function charge() {
    alert(`Charged ${formatIDR(total)} for ${lines.length} item(s). (demo)`)
    setLines([])
  }

  return (
    <div className="pos-layout">
      <section className="pos-catalog">
        {CATALOG.map((product) => (
          <button
            key={product.id}
            type="button"
            className="pos-product"
            onClick={() => addProduct(product)}
          >
            <span className="pos-product-name">{product.name}</span>
            <span className="pos-product-cat">{product.category}</span>
            <span className="pos-product-price">{formatIDR(product.price)}</span>
          </button>
        ))}
      </section>

      <aside className="pos-cart">
        <h2>Cart</h2>
        {lines.length === 0 ? (
          <p className="pos-empty">No items yet — tap a product to add.</p>
        ) : (
          <ul className="pos-lines">
            {lines.map((line) => (
              <li key={line.product.id} className="pos-line">
                <span className="pos-line-name">{line.product.name}</span>
                <span className="pos-line-qty">
                  <button type="button" onClick={() => changeQty(line.product.id, -1)}>
                    −
                  </button>
                  {line.quantity}
                  <button type="button" onClick={() => changeQty(line.product.id, 1)}>
                    +
                  </button>
                </span>
                <span className="pos-line-sub">
                  {formatIDR(line.product.price * line.quantity)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="pos-total">
          <span>Total</span>
          <strong>{formatIDR(total)}</strong>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={lines.length === 0}
          onClick={charge}
        >
          Charge
        </button>
      </aside>
    </div>
  )
}

export function CashierPage() {
  const { data: session, isPending } = useSession()

  if (isPending) {
    return <p>Checking session…</p>
  }

  if (!session) {
    return <Navigate to="/login" />
  }

  return (
    <main>
      <h1>Cashier</h1>
      <Register />
    </main>
  )
}
