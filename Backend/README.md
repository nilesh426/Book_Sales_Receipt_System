# Wangmay Receipt Management - Flask Backend

## 1. Create and activate a virtual environment (Windows PowerShell)

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
```

## 2. Install packages

```powershell
pip install -r requirements.txt
```

## 3. Configure MySQL

Copy `.env.example` to `.env` and enter your MySQL password.
Keep `DB_NAME=book_festival` because that is the existing database.

## 4. Run the backend

```powershell
python app.py
```

## 5. Test the connection

Open `http://127.0.0.1:5000/api/health`

Expected:
`{"database":"connected","database_name":"book_festival","status":"ok"}`

Book list:
`http://127.0.0.1:5000/api/books`

## API endpoints

- `GET /api/health` - database connection test
- `GET /api/books` - active book catalogue
- `POST /api/receipts` - create and save a receipt
- `GET /api/receipts?search=...` - search recent receipts

### Example POST body

```json
{
  "customer_name": "Sample Customer",
  "mobile": "9876543210",
  "city": "Sawantwadi",
  "payment_type": "Cash",
  "items": [
    {"book_id": 1, "quantity": 2},
    {"book_id": 3, "quantity": 1}
  ]
}
```

The backend fetches book prices from MySQL; it does not trust prices sent by the browser.
A repeat customer with the same mobile number reuses the existing customer record.
Receipt numbers are created from the database AUTO_INCREMENT receipt ID.

## Important deployment note

This backend is configured for local development. For multi-computer use, deploy the Flask API and MySQL database to hosting, then point the React frontend to the deployed API. Do not expose MySQL directly to public internet. Use a private network/firewall and regular backups.
