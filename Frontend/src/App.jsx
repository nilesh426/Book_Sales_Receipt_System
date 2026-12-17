import { useEffect, useMemo, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(n || 0));

export default function App() {
  const [page, setPage] = useState("new");
  const [books, setBooks] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [bookSearch, setBookSearch] = useState("");
  const [selectedBookId, setSelectedBookId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [items, setItems] = useState([]);
  const [customer, setCustomer] = useState({
    customer_name: "",
    mobile: "",
    city: "",
  });
  const [paymentType, setPaymentType] = useState("Cash");
  const [saving, setSaving] = useState(false);
  const [createdReceipt, setCreatedReceipt] = useState(null);
  const [history, setHistory] = useState([]);
  const [historySearch, setHistorySearch] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);

  const selectedBook = books.find(
    (b) => String(b.id) === String(selectedBookId),
  );
  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.book_name.toLowerCase().includes(q) ||
        b.book_code.toLowerCase().includes(q) ||
        b.language.toLowerCase().includes(q),
    );
  }, [books, bookSearch]);

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  async function loadBooks() {
    setLoadingBooks(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/books`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load books.");
      setBooks(data);
    } catch (e) {
      setError(
        `Unable to load book list. Make sure Flask is running. ${e.message}`,
      );
    } finally {
      setLoadingBooks(false);
    }
  }

  async function loadHistory(search = historySearch) {
    setHistoryLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/receipts?search=${encodeURIComponent(search)}`,
      );
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Could not load receipt history.");
      setHistory(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    loadBooks();
  }, []);

  function addBook() {
    setError("");
    setNotice("");
    if (!selectedBook) return setError("Please select a book.");
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1)
      return setError("Quantity must be at least 1.");
    setItems((prev) => {
      const found = prev.find((x) => x.book_id === selectedBook.id);
      if (found)
        return prev.map((x) =>
          x.book_id === selectedBook.id
            ? { ...x, quantity: x.quantity + qty }
            : x,
        );
      return [
        ...prev,
        {
          book_id: selectedBook.id,
          book_name: selectedBook.book_name,
          book_code: selectedBook.book_code,
          price: Number(selectedBook.price),
          quantity: qty,
        },
      ];
    });
    setSelectedBookId("");
    setBookSearch("");
    setQuantity(1);
  }

  function changeQuantity(bookId, value) {
    const qty = Number(value);
    if (!Number.isInteger(qty) || qty < 1) return;
    setItems((prev) =>
      prev.map((x) => (x.book_id === bookId ? { ...x, quantity: qty } : x)),
    );
  }

  async function submitReceipt(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!items.length) return setError("Please add at least one book.");
    if (!/^[0-9+\-\s()]{7,20}$/.test(customer.mobile.trim())) {
      return setError("Please enter a valid mobile number.");
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/receipts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...customer,
          payment_type: paymentType,
          items: items.map((x) => ({
            book_id: x.book_id,
            quantity: x.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Receipt could not be saved.");
      setCreatedReceipt(data);
      setItems([]);
      setCustomer({ customer_name: "", mobile: "", city: "" });
      setPaymentType("Cash");
      setNotice("Receipt saved successfully.");
      setPage("receipt");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function startNewReceipt() {
    setCreatedReceipt(null);
    setError("");
    setNotice("");
    setItems([]);
    setCustomer({ customer_name: "", mobile: "", city: "" });
    setPaymentType("Cash");
    setPage("new");
  }

  async function viewReceipt(receiptId) {
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/receipts/${receiptId}`);

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Unable to fetch receipt");
      }

      setCreatedReceipt(data);
      setPage("receipt");
    } catch (error) {
      setError(error.message);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-mark">श्री</div>
        <div className="brand-copy">
          <h1>श्री पंत समर्थ</h1>
          <p>Sales • Billing • Records </p>
        </div>
        <div className="topbar-tag">BOOK SALES</div>
      </header>

      <nav className="tabs">
        <button
          className={page === "new" ? "tab active" : "tab"}
          onClick={startNewReceipt}
        >
          ＋ New Receipt
        </button>
        <button
          className={page === "history" ? "tab active" : "tab"}
          onClick={() => {
            setPage("history");
            loadHistory("");
          }}
        >
          Receipt History
        </button>
      </nav>

      <main>
        {error && <div className="alert error">{error}</div>}
        {notice && <div className="alert success">{notice}</div>}

        {page === "new" && (
          <form onSubmit={submitReceipt} className="layout">
            <section className="panel">
              <div className="section-heading">
                <div>
                  <span className="step">01</span>
                  <h2>Customer Details</h2>
                </div>
                <span className="muted small">Enter buyer information</span>
              </div>
              <div className="form-grid">
                <label className="field full">
                  Customer Name
                  <input
                    required
                    value={customer.customer_name}
                    onChange={(e) =>
                      setCustomer({
                        ...customer,
                        customer_name: e.target.value,
                      })
                    }
                    placeholder="Enter customer name"
                  />
                </label>
                <label className="field">
                  Mobile Number
                  <input
                    required
                    value={customer.mobile}
                    onChange={(e) =>
                      setCustomer({ ...customer, mobile: e.target.value })
                    }
                    placeholder="Enter mobile number"
                    inputMode="tel"
                  />
                </label>
                <label className="field">
                  City
                  <input
                    required
                    value={customer.city}
                    onChange={(e) =>
                      setCustomer({ ...customer, city: e.target.value })
                    }
                    placeholder="Enter city"
                  />
                </label>
              </div>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <span className="step">02</span>
                  <h2>Select Books</h2>
                </div>
                <span className="muted small">
                  {books.length} books available
                </span>
              </div>
              {loadingBooks ? (
                <p className="muted">Loading book catalogue...</p>
              ) : (
                <>
                  <div className="book-entry">
                    <label className="field book-select">
                      Choose Book
                      <select
                        value={selectedBookId}
                        onChange={(e) => setSelectedBookId(e.target.value)}
                      >
                        <option value="">Select a book</option>
                        {filteredBooks.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.book_name} — {b.language}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field qty-field">
                      Qty
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                      />
                    </label>
                    <label className="field price-field">
                      Price
                      <input
                        readOnly
                        value={selectedBook ? money(selectedBook.price) : "—"}
                      />
                    </label>
                    <button
                      type="button"
                      className="primary add-button"
                      onClick={addBook}
                    >
                      Add Book
                    </button>
                  </div>
                  {/* <p className="hint">
                    Price is fetched directly from the saved MySQL book
                    catalogue.
                  </p> */}
                </>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Book Name</th>
                      <th>Price</th>
                      <th>Quantity</th>
                      <th>Amount</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="empty">
                          No books added yet.
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => (
                        <tr key={item.book_id}>
                          <td>
                            <strong>{item.book_name}</strong>
                            <small>{item.book_code}</small>
                          </td>
                          <td>{money(item.price)}</td>
                          <td>
                            <input
                              className="table-qty"
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) =>
                                changeQuantity(item.book_id, e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <strong>{money(item.price * item.quantity)}</strong>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="remove"
                              onClick={() =>
                                setItems(
                                  items.filter(
                                    (x) => x.book_id !== item.book_id,
                                  ),
                                )
                              }
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="total-row">
                <span>Total Amount</span>
                <strong>{money(total)}</strong>
              </div>
            </section>

            <section className="panel bottom-panel">
              <div className="section-heading">
                <div>
                  <span className="step">03</span>
                  <h2>Payment Details</h2>
                </div>
              </div>
              <div className="payment-options">
                <label
                  className={
                    paymentType === "Cash"
                      ? "payment-option chosen"
                      : "payment-option"
                  }
                >
                  <input
                    type="radio"
                    name="payment"
                    value="Cash"
                    checked={paymentType === "Cash"}
                    onChange={() => setPaymentType("Cash")}
                  />
                  <span>💵</span>
                  <b>Cash</b>
                </label>
                <label
                  className={
                    paymentType === "Online"
                      ? "payment-option chosen"
                      : "payment-option"
                  }
                >
                  <input
                    type="radio"
                    name="payment"
                    value="Online"
                    checked={paymentType === "Online"}
                    onChange={() => setPaymentType("Online")}
                  />
                  <span>📱</span>
                  <b>Online</b>
                </label>
              </div>
              <button
                className="primary generate-button"
                disabled={saving || !items.length || loadingBooks}
              >
                {saving
                  ? "Saving Receipt..."
                  : `Generate Receipt • ${money(total)}`}
              </button>
              {/* <p className="hint centered">
                Receipt number and customer ID are assigned automatically after
                saving.
              </p> */}
            </section>
          </form>
        )}

        {page === "receipt" && createdReceipt && (
          <Receipt receipt={createdReceipt} onNew={startNewReceipt} />
        )}

        {page === "history" && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <span className="step">↻</span>
                <h2>Receipt History</h2>
              </div>
              <button className="secondary" onClick={() => loadHistory()}>
                Refresh
              </button>
            </div>
            <form
              className="history-search"
              onSubmit={(e) => {
                e.preventDefault();
                loadHistory(historySearch);
              }}
            >
              <input
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search receipt number, customer name or mobile"
              />
              <button className="primary">Search</button>
            </form>
            {historyLoading ? (
              <p className="muted">Loading receipts...</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Receipt No.</th>
                      <th>Date</th>
                      <th>Customer</th>
                      <th>Mobile</th>
                      <th>Payment</th>
                      <th>Total</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {history.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="empty">
                          No receipts found.
                        </td>
                      </tr>
                    ) : (
                      history.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <strong>{r.receipt_number}</strong>
                            <small>{r.customer_code}</small>
                          </td>

                          <td>
                            {new Date(
                              r.receipt_date.replace(" ", "T"),
                            ).toLocaleString()}
                          </td>

                          <td>{r.customer_name}</td>
                          <td>{r.mobile}</td>
                          <td>{r.payment_type}</td>

                          <td>
                            <strong>{money(r.total_amount)}</strong>
                          </td>

                          <td>
                            <button
                              type="button"
                              className="primary"
                              onClick={() => viewReceipt(r.id)}
                            >
                              View Receipt
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {/* <p className="hint">
              
            </p> */}
          </section>
        )}
      </main>
      <footer>
        Wangmay Receipt System 
      </footer>
    </div>
  );
}

function Receipt({ receipt, onNew }) {
  return (
    <section className="receipt-area">
      <div className="receipt-actions no-print">
        <button className="secondary" onClick={onNew}>
          ＋ New Receipt
        </button>
        <button className="primary" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>
      <article className="receipt-paper">
        <div className="receipt-brand">
          <h1>श्री पंत समर्थ</h1>
          <h2>WANGMAY BOOK SALES RECEIPT</h2>
          <p>भक्ती • साहित्य • सेवा</p>
        </div>
        <div className="receipt-meta">
          <div>
            <span>Receipt Number</span>
            <b>{receipt.receipt_number}</b>
          </div>
          <div>
            <span>Customer ID</span>
            <b>{receipt.customer_code}</b>
          </div>
          <div>
            <span>Date</span>
            <b>
              {receipt.receipt_date
                ? new Date(
                    receipt.receipt_date.replace(" ", "T"),
                  ).toLocaleString()
                : new Date().toLocaleString()}
            </b>
          </div>{" "}
        </div>
        <div className="customer-block">
          <h3>Customer Details</h3>
          <p>
            <span>Name</span>
            <b>{receipt.customer_name}</b>
          </p>
          <p>
            <span>Mobile</span>
            <b>{receipt.mobile}</b>
          </p>
          <p>
            <span>City</span>
            <b>{receipt.city}</b>
          </p>
        </div>
        <table className="receipt-table">
          <thead>
            <tr>
              <th>Book Name</th>
              <th>Rate</th>
              <th>Qty</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {receipt.items.map((item, i) => (
              <tr key={i}>
                <td>{item.book_name}</td>
                <td>{money(item.unit_price)}</td>
                <td>{item.quantity}</td>
                <td>{money(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="receipt-total">
          <span>Grand Total</span>
          <b>{money(receipt.total_amount)}</b>
        </div>
        <div className="receipt-payment">
          Payment Type: <b>{receipt.payment_type}</b>
        </div>
        <div className="thankyou">Thank you! Please visit again.</div>
      </article>
    </section>
  );
}
