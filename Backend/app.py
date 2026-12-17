import os
from datetime import datetime
from decimal import Decimal

import mysql.connector 
from mysql.connector import Error  
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

load_dotenv()

app = Flask(__name__)
CORS(app)  # During development. Restrict origins to your deployed frontend later.



def get_connection():
    connection_config = {
        "host": os.getenv("DB_HOST", "localhost"),
        "port": int(os.getenv("DB_PORT", "3306")),
        "user": os.getenv("DB_USER", "root"),
        "password": os.getenv("DB_PASSWORD", ""),
        "database": os.getenv("DB_NAME", "book_festival"),
        "autocommit": False,
    }

    # Enable secure TLS when a CA certificate is configured.
    ssl_ca = os.getenv("DB_SSL_CA", "").strip()

    if ssl_ca:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        ca_path = os.path.join(base_dir, ssl_ca)

        connection_config.update({
            "ssl_ca": ca_path,
            "ssl_verify_cert": True,
            "ssl_verify_identity": True,
        })

    return mysql.connector.connect(**connection_config)


def money(value):
    return float(value) if isinstance(value, Decimal) else value


@app.get("/api/health")
def health():
    try:
        conn = get_connection()
        conn.close()
        return jsonify({"status": "ok", "database": "connected", "database_name": os.getenv("DB_NAME", "book_festival")})
    except Error as exc:
        return jsonify({"status": "error", "message": str(exc)}), 500


@app.get("/api/books")
def get_books():
    try:
        conn = get_connection()
        cur = conn.cursor(dictionary=True)
        cur.execute("""
            SELECT id, book_code, book_name, language, price
            FROM books
            WHERE is_active = TRUE
            ORDER BY language, book_code
        """)
        books = cur.fetchall()
        cur.close()
        conn.close()
        for book in books:
            book["price"] = money(book["price"])
        return jsonify(books)
    except Error as exc:
        return jsonify({"error": str(exc)}), 500


@app.post("/api/receipts")
def create_receipt():
    data = request.get_json(silent=True) or {}
    customer_name = str(data.get("customer_name", "")).strip()
    mobile = str(data.get("mobile", "")).strip()
    city = str(data.get("city", "")).strip()
    payment_type = data.get("payment_type")
    items = data.get("items")

    if not customer_name or not mobile or not city:
        return jsonify({"error": "Customer name, mobile number and city are required."}), 400
    if payment_type not in ("Cash", "Online"):
        return jsonify({"error": "Payment type must be Cash or Online."}), 400
    if not isinstance(items, list) or not items:
        return jsonify({"error": "Add at least one book to the receipt."}), 400

    conn = None
    cur = None
    try:
        conn = get_connection()
        cur = conn.cursor(dictionary=True)
        conn.start_transaction()

        # Reuse the same customer ID for repeat purchases with the same mobile.
        # LAST_INSERT_ID(id) safely returns the existing row ID on duplicate mobile.
        cur.execute("""
            INSERT INTO customers (customer_name, mobile, city)
            VALUES (%s, %s, %s)
            ON DUPLICATE KEY UPDATE
                id = LAST_INSERT_ID(id),
                customer_name = VALUES(customer_name),
                city = VALUES(city)
        """, (customer_name, mobile, city))
        customer_id = cur.lastrowid

        customer_code = f"CUST-{customer_id:06d}"
        cur.execute("""
            UPDATE customers
            SET customer_code = %s
            WHERE id = %s AND (customer_code IS NULL OR customer_code = '')
        """, (customer_code, customer_id))

        clean_items = []
        total = Decimal("0.00")
        for item in items:
            try:
                book_id = int(item.get("book_id"))
                quantity = int(item.get("quantity"))
            except (TypeError, ValueError, AttributeError):
                raise ValueError("Each item must have a valid book_id and quantity.")
            if quantity < 1:
                raise ValueError("Book quantity must be at least 1.")

            cur.execute("""
                SELECT id, book_name, price
                FROM books
                WHERE id = %s AND is_active = TRUE
            """, (book_id,))
            book = cur.fetchone()
            if not book:
                raise ValueError(f"Book ID {book_id} was not found or is inactive.")

            unit_price = Decimal(str(book["price"]))
            line_total = unit_price * quantity
            total += line_total
            clean_items.append({
                "book_id": book["id"],
                "book_name": book["book_name"],
                "unit_price": unit_price,
                "quantity": quantity,
                "line_total": line_total,
            })

        cur.execute("""
            INSERT INTO receipts (customer_id, payment_type, total_amount)
            VALUES (%s, %s, %s)
        """, (customer_id, payment_type, total))
        receipt_id = cur.lastrowid

        # Receipt ID is an AUTO_INCREMENT value, so concurrent computers
        # cannot generate the same receipt number.
        receipt_number = f"WNG-{datetime.now().strftime('%Y%m%d')}-{receipt_id:06d}"
        cur.execute("""
            UPDATE receipts
            SET receipt_number = %s
            WHERE id = %s
        """, (receipt_number, receipt_id))

        for item in clean_items:
            cur.execute("""
                INSERT INTO receipt_items
                    (receipt_id, book_id, book_name_snapshot, unit_price, quantity, line_total)
                VALUES (%s, %s, %s, %s, %s, %s)
            """, (
                receipt_id, item["book_id"], item["book_name"],
                item["unit_price"], item["quantity"], item["line_total"]
            ))

        conn.commit()
        return jsonify({
            "message": "Receipt created successfully.",
            "receipt_id": receipt_id,
            "receipt_number": receipt_number,
            "customer_id": customer_id,
            "customer_code": customer_code,
            "customer_name": customer_name,
            "mobile": mobile,
            "city": city,
            "payment_type": payment_type,
            "total_amount": float(total),
            "items": [{
                "book_id": x["book_id"],
                "book_name": x["book_name"],
                "unit_price": float(x["unit_price"]),
                "quantity": x["quantity"],
                "line_total": float(x["line_total"]),
            } for x in clean_items],
        }), 201

    except ValueError as exc:
        if conn:
            conn.rollback()
        return jsonify({"error": str(exc)}), 400
    except Error as exc:
        if conn:
            conn.rollback()
        return jsonify({"error": f"Database error: {str(exc)}"}), 500
    finally:
        if cur:
            cur.close()
        if conn:
            conn.close()


@app.get("/api/receipts")
def list_receipts():
    search = request.args.get("search", "").strip()
    try:
        conn = get_connection()
        cur = conn.cursor(dictionary=True)
        like = f"%{search}%"
        cur.execute("""
            SELECT r.id, r.receipt_number, r.receipt_date, r.payment_type,
                   r.total_amount, c.customer_code, c.customer_name, c.mobile, c.city
            FROM receipts r
            JOIN customers c ON c.id = r.customer_id
            WHERE (%s = '' OR r.receipt_number LIKE %s
                   OR c.customer_name LIKE %s OR c.mobile LIKE %s)
            ORDER BY r.id DESC
            LIMIT 200
        """, (search, like, like, like))
        rows = cur.fetchall()
        cur.close()
        conn.close()
        for row in rows:
            row["total_amount"] = money(row["total_amount"])
            row["receipt_date"] = row["receipt_date"].isoformat(sep=" ")
        return jsonify(rows)
    except Error as exc:
        return jsonify({"error": str(exc)}), 500


@app.get("/api/receipts/<int:receipt_id>")
def get_receipt(receipt_id):
    try:
        conn = get_connection()
        cur = conn.cursor(dictionary=True)

        cur.execute("""
            SELECT r.id, r.receipt_number, r.receipt_date,
                   r.payment_type, r.total_amount,
                   c.customer_code, c.customer_name,
                   c.mobile, c.city
            FROM receipts r
            JOIN customers c ON c.id = r.customer_id
            WHERE r.id = %s
        """, (receipt_id,))

        receipt = cur.fetchone()

        if not receipt:
            return jsonify({"error": "Receipt not found"}), 404

        cur.execute("""
            SELECT book_id, book_name_snapshot AS book_name,
                   unit_price, quantity, line_total
            FROM receipt_items
            WHERE receipt_id = %s
        """, (receipt_id,))

        receipt["items"] = cur.fetchall()

        receipt["total_amount"] = float(receipt["total_amount"])
        receipt["receipt_date"] = receipt["receipt_date"].isoformat(sep=" ")

        for item in receipt["items"]:
            item["unit_price"] = float(item["unit_price"])
            item["line_total"] = float(item["line_total"])

        cur.close()
        conn.close()

        return jsonify(receipt)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
