"""Reads sleep, HRV, resting heart rate, weight and cardio from Garmin Connect,
encrypts it with SYNC_KEY and writes out/garmin.bin. Only a phone that has the same key can read it.
Uses the unofficial garminconnect library, so it can stop working when Garmin changes something."""
import base64, datetime as dt, json, os, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

E = os.environ.get
STATE = "state/garmin.bin"


def key():
    s = (E("SYNC_KEY") or "").strip()
    try:
        k = base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
    except Exception:
        k = b""
    if len(k) != 32:
        sys.exit("SYNC_KEY is missing or wrong. Copy it from the app: Settings, Garmin.")
    return AESGCM(k)


def seal(o, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    iv = os.urandom(12)
    with open(path, "wb") as f:
        f.write(iv + key().encrypt(iv, json.dumps(o, separators=(",", ":")).encode(), None))


def unseal(path):
    try:
        b = open(path, "rb").read()
        return json.loads(key().decrypt(b[:12], b[12:], None))
    except Exception:
        return {}


def signin(Garmin):
    st, code = unseal(STATE), (E("MFA_CODE") or "").strip()
    if code and st.get("mfa"):
        g = Garmin()
        g.resume_login(st["mfa"], code)
        return g
    if st.get("token"):
        try:
            g = Garmin()
            g.login(st["token"])
            return g
        except Exception as e:
            print("Saved sign-in no longer works:", type(e).__name__)
    if not (E("GARMIN_EMAIL") and E("GARMIN_PASSWORD")):
        sys.exit("Add GARMIN_EMAIL and GARMIN_PASSWORD under Settings, Secrets and variables, Actions.")
    g = Garmin(E("GARMIN_EMAIL"), E("GARMIN_PASSWORD"), return_on_mfa=True)
    r, state = g.login()
    if r == "needs_mfa":
        seal({"mfa": state}, STATE)
        with open(E("GITHUB_OUTPUT", os.devnull), "a") as f:
            f.write("wait=1\n")
        print("::warning::Garmin sent you a code. Run this workflow again now and type the code in.")
        sys.exit(0)
    return g


def day(d):
    return d.replace("-", "")[:8]


def shape(sleep, hrv, rhr, weigh, acts):
    """Garmin answers -> the app's format. Anything missing is left out."""
    D = {}

    def put(d, k, v):
        if d and v:
            D.setdefault(day(d), {})[k] = v

    for d, s in sleep.items():
        put(d, "sl", round((((s or {}).get("dailySleepDTO") or {}).get("sleepTimeSeconds") or 0) / 3600, 2))
    for d, h in hrv.items():
        put(d, "hrv", ((h or {}).get("hrvSummary") or {}).get("lastNightAvg"))
    for r in rhr or []:
        put(r.get("calendarDate"), "rhr", r.get("value"))
    for s in (weigh or {}).get("dailyWeightSummaries") or []:
        w = (s.get("latestWeight") or {}).get("weight")
        put(s.get("summaryDate"), "w", round(w / 1000, 2) if w else None)
    R = []
    for a in acts or []:
        t = ((a.get("activityType") or {}).get("typeKey") or "").lower()
        kind = next((v for k, v in (("run", "run"), ("cycl", "bike"), ("bik", "bike"), ("row", "row"), ("walk", "walk"), ("hik", "walk")) if k in t), None)
        sec = a.get("movingDuration") or a.get("duration") or 0
        if kind and sec >= 300 and a.get("startTimeGMT"):
            at = dt.datetime.fromisoformat(a["startTimeGMT"]).replace(tzinfo=dt.timezone.utc)
            R.append({"id": a.get("activityId"), "t": int(at.timestamp() * 1000), "k": kind, "km": round((a.get("distance") or 0) / 1000, 2), "min": round(sec / 60, 2), "hr": round(a["averageHR"]) if a.get("averageHR") else None})
    return {"at": int(dt.datetime.now(dt.timezone.utc).timestamp() * 1000), "days": D, "runs": R}


def main():
    key()
    from garminconnect import Garmin

    g = signin(Garmin)
    today = dt.date.today()
    n = min(90, max(2, int(E("DAYS") or 5)))
    days = [(today - dt.timedelta(i)).isoformat() for i in range(n)]
    a, z = days[-1], days[0]
    bad = []

    def get(f, *x):
        try:
            return f(*x)
        except Exception as e:
            bad.append(f"{f.__name__}: {type(e).__name__}")

    o = shape({d: get(g.get_sleep_data, d) for d in days}, {d: get(g.get_hrv_data, d) for d in days}, get(g.get_rhr_daily, a, z), get(g.get_weigh_ins, a, z), get(g.get_activities_by_date, a, z))
    old = unseal("out/garmin.bin")
    o["days"] = dict(sorted({**old.get("days", {}), **o["days"]}.items())[-120:])
    o["runs"] = sorted({r["id"]: r for r in old.get("runs", []) + o["runs"]}.values(), key=lambda r: r["t"])[-80:]
    seal(o, "out/garmin.bin")
    seal({"token": g.client.dumps()}, STATE)
    print("Days:", len(o["days"]), "Cardio:", len(o["runs"]), "Problems:", sorted(set(bad)) or "none")


if __name__ == "__main__":
    main()
