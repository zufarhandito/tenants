import { formatIDR } from '@backsite/shared'
import { Navigate } from '@tanstack/react-router'
import { useAtomValue, useSetAtom } from 'jotai'
import { useSession } from '../lib/auth-client'
import {
  addProductAtom,
  catalogAtom,
  changeQuantityAtom,
  clearOrderAtom,
  isOrderEmptyAtom,
  lineSubtotal,
  orderLinesAtom,
  orderSummary,
  orderTotalAtom,
} from '../modules/order'

function Register() {
  const catalog = useAtomValue(catalogAtom)
  const lines = useAtomValue(orderLinesAtom)
  const total = useAtomValue(orderTotalAtom)
  const isEmpty = useAtomValue(isOrderEmptyAtom)

  const addProduct = useSetAtom(addProductAtom)
  const changeQty = useSetAtom(changeQuantityAtom)
  const clearOrder = useSetAtom(clearOrderAtom)

  function charge() {
    alert(orderSummary(lines))
    clearOrder()
  }

  return (
    <div className="pos-layout">
      <section className="pos-catalog">
        {catalog.map((product) => (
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
        {isEmpty ? (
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
                <span className="pos-line-sub">{formatIDR(lineSubtotal(line))}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="pos-total">
          <span>Total</span>
          <strong>{formatIDR(total)}</strong>
        </div>
        <button type="button" className="btn-primary" disabled={isEmpty} onClick={charge}>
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
