# Data model

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ listings : owns
  users ||--o{ shortlist : saves
  listings ||--o{ listing_photos : shows
  listings ||--o{ payment_events : records
  listings ||--o{ shortlist : appears
  universities ||--o{ listings : "search centre, not a foreign key"
  users {
    text id
    text email
    text role
  }
  listings {
    text id
    text owner_id
    float lat
    float lng
    text payment_status
    timestamptz paid_until
  }
  shortlist {
    text user_id
    text listing_id
  }
```

University coordinates are reference data, not a foreign key on a listing. A listing has its own pin. Sample rows are demo data.
