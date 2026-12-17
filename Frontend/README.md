# Wangmay Receipt System - React Frontend

## Requirements
- Node.js LTS installed
- Flask backend running at http://127.0.0.1:5000
- MySQL database `book_festival` connected to Flask

## Run
Open this folder in VS Code, then run:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, normally http://localhost:5173.

## API URL
By default, this frontend calls `http://127.0.0.1:5000`.
If your Flask API runs elsewhere, create `.env` with:

```env
VITE_API_BASE_URL=http://127.0.0.1:5000
```

Restart Vite after changing `.env`.

## Included
- New receipt form
- Customer details
- Book search/filter and database price lookup
- Multiple books and quantities
- Cash/Online payment selection
- Saves receipt through Flask API
- Receipt preview and browser Print / Save as PDF
- Receipt history search

## Note
This is the local development frontend. It is not yet publicly deployed. For shared multi-computer use, deploy the Flask API and MySQL database to cloud hosting, then set `VITE_API_BASE_URL` to the deployed API URL and build/deploy this frontend.
