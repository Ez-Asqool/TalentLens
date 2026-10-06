from fastapi import FastAPI

app = FastAPI(title="TalentLens API")


@app.get("/health")
async def health() -> dict[str, str]:
    # Does not touch the database: used for monitoring and the keep-warm ping
    # (architecture.md section 2).
    return {"status": "ok"}
