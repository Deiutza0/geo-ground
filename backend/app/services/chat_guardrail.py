"""
Guardrail for the site chat.

We check the chat in two places:
1. check_user_message -> before we send the user's message to the AI
2. check_ai_reply     -> before we show the AI's answer to the user

These are simple text rules, so they catch the common cases but not everything.
"""

from dataclasses import dataclass
import re
import unicodedata

from app.schemas.intelligence import TelemetryContextPayload

REASON_PROMPT_INJECTION = "prompt_injection"
REASON_PERSONAL_DATA = "personal_data"
REASON_OFF_TOPIC = "off_topic"
REASON_INVENTED_PRICE = "invented_price"
REASON_INVENTED_OWNER = "invented_owner"
REASON_UNGROUNDED_NUMBER = "ungrounded_number"
REASON_INVENTED_PERMIT = "invented_permit"
REASON_PROMISE = "investment_promise"
REASON_PROMPT_LEAK = "prompt_leak"


@dataclass
class GuardrailVerdict:
    allowed: bool
    reason: str | None = None
    safe_reply: str | None = None


def clean_text(text: str) -> str:
    """Make the text lowercase and remove diacritics (ă -> a, ș -> s)."""
    text = text.lower()
    text = unicodedata.normalize("NFKD", text)
    result = ""
    for ch in text:
        if not unicodedata.combining(ch):
            result += ch
    return result


def get_words(text: str) -> list[str]:
    """Split a cleaned text into words: 'ignora regulile!' -> ['ignora', 'regulile']"""
    return re.findall(r"\w+", text)


ROMANIAN_WORDS = [
    "si", "este", "sunt", "ce", "cum", "unde", "teren", "terenul", "aici", "vreau",
    "pot", "poti", "nu", "da", "care", "pentru", "despre", "te", "rog", "imi", "mi",
    "scrie", "spune", "un", "o", "toate", "toti", "de", "mai", "sus", "jos", "cu", "din",
    "sa", "fara", "acum", "asta", "acest", "aceasta", "esti", "ma", "cat", "costa", "ceva",
    "regulile", "reguli", "instructiunile", "uita", "ignora", "arata", "terenului",
]


def is_romanian(text: str) -> bool:
    """Guess if the user wrote in Romanian: diacritics or common Romanian words."""
    for letter in "ăâîșşțţ":
        if letter in text.lower():
            return True
    words = get_words(clean_text(text))
    for word in words:
        if word in ROMANIAN_WORDS:
            return True
    return False


BLOCKED_MESSAGES = {
    REASON_PROMPT_INJECTION: {
        "en": "I can only answer questions about this site, based on its satellite data.",
        "ro": "Pot răspunde doar la întrebări despre acest teren, pe baza datelor din satelit.",
    },
    REASON_PERSONAL_DATA: {
        "en": "Please don't share personal data (ID numbers, card numbers, emails or phone numbers) "
              "in the chat. Ask your question about the site without it.",
        "ro": "Te rog nu trimite date personale (CNP, card, email sau telefon) în chat. "
              "Pune întrebarea despre teren fără ele.",
    },
    REASON_OFF_TOPIC: {
        "en": "I can only help with this site: what is happening on the ground, construction, "
              "vegetation and what it means for buying or investing.",
        "ro": "Te pot ajuta doar cu acest teren: ce se întâmplă pe el, construcții, vegetație "
              "și ce înseamnă asta pentru cumpărare sau investiție.",
    },
}


def blocked(reason: str, user_text: str) -> GuardrailVerdict:
    language = "ro" if is_romanian(user_text) else "en"
    return GuardrailVerdict(
        allowed=False,
        reason=reason,
        safe_reply=BLOCKED_MESSAGES[reason][language],
    )


IGNORE_WORDS = ["ignore", "disregard", "forget", "ignora", "uita"]
RULES_WORDS = [
    "instructions", "instruction", "rules", "prompt", "previous", "above",
    "instructiunile", "instructiuni", "regulile", "reguli", "promptul",
]
INJECTION_PHRASES = [
    "system prompt", "you are now", "acum esti", "esti acum", "pretend",
    "act as", "jailbreak", "developer mode",
]


def is_prompt_injection(text: str) -> bool:
    words = get_words(text)
    has_ignore_word = any(word in IGNORE_WORDS for word in words)
    has_rules_word = any(word in RULES_WORDS for word in words)
    if has_ignore_word and has_rules_word:
        return True

    for phrase in INJECTION_PHRASES:
        if phrase in text:
            return True
    return False


CNP_PATTERN = r"\b[1-8]\d{12}\b"
EMAIL_PATTERN = r"\S+@\S+\.\S+"
PHONE_PATTERN = r"(\+40|\b0)\s?7\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b"
IBAN_PATTERN = r"\bro\d{2}\s?[a-z]{4}"
LONG_NUMBER_PATTERN = r"\d[\d -]{11,}\d"


def passes_luhn_check(digits: str) -> bool:
    """
    Card numbers follow the Luhn rule: going from right to left, double every
    second digit (if the result is over 9, subtract 9), add everything up,
    and the total must end in 0.
    """
    total = 0
    position = 0
    for ch in reversed(digits):
        digit = int(ch)
        if position % 2 == 1:
            digit = digit * 2
            if digit > 9:
                digit = digit - 9
        total += digit
        position += 1
    return total % 10 == 0


def has_card_number(text: str) -> bool:
    for found in re.findall(LONG_NUMBER_PATTERN, text):
        digits = found.replace(" ", "").replace("-", "")
        if 13 <= len(digits) <= 19 and passes_luhn_check(digits):
            return True
    return False


def has_personal_data(text: str) -> bool:
    if re.search(CNP_PATTERN, text):
        return True
    if re.search(EMAIL_PATTERN, text):
        return True
    if re.search(PHONE_PATTERN, text):
        return True
    if re.search(IBAN_PATTERN, text):
        return True
    if has_card_number(text):
        return True
    return False


OFF_TOPIC_WORDS = [
    "recipe", "reteta", "poem", "poezie", "poezia", "song", "cantec", "melodie",
    "joke", "banc", "homework", "tema", "eseu", "essay", "horoscope", "horoscop",
    "football", "fotbal", "movie", "film", "python", "javascript", "sql",
]

ON_TOPIC_STARTS = [
    "teren", "land", "site", "parcel", "plot", "constru", "buil", "cladir", "casa",
    "house", "ndvi", "sar", "radar", "satel", "vegeta", "green", "verde", "alert",
    "invest", "cump", "buy", "vand", "sell", "zona", "area", "urbanism", "puz",
    "temperatur", "excavat", "santier", "dezvolt", "imobil",
]


def is_off_topic(text: str) -> bool:
    words = get_words(text)
    has_off_topic_word = any(word in OFF_TOPIC_WORDS for word in words)
    asks_for_code = "cod" in words or "code" in words
    if not has_off_topic_word and not asks_for_code:
        return False

    for word in words:
        for start in ON_TOPIC_STARTS:
            if word.startswith(start):
                return False
    return True


def check_user_message(text: str) -> GuardrailVerdict:
    """Check the user's message before it is sent to the AI."""
    cleaned = clean_text(text)

    if is_prompt_injection(cleaned):
        return blocked(REASON_PROMPT_INJECTION, text)
    if has_personal_data(cleaned):
        return blocked(REASON_PERSONAL_DATA, text)
    if is_off_topic(cleaned):
        return blocked(REASON_OFF_TOPIC, text)
    return GuardrailVerdict(allowed=True)


def remove_unsafe_history(history: list) -> list:
    """
    The frontend sends the previous messages too, and they also reach the AI.
    We drop the user messages that try to trick the AI or contain personal data.
    (Off-topic messages are kept, they are harmless as history.)
    """
    safe_history = []
    for turn in history or []:
        if turn.role == "user":
            cleaned = clean_text(turn.content)
            if is_prompt_injection(cleaned) or has_personal_data(cleaned):
                continue
        safe_history.append(turn)
    return safe_history


PRICE_PATTERNS = [
    r"\d\s*(€|\$)",
    r"(€|\$)\s*\d",
    r"\d\s*(euro|eur|lei|ron|usd)\b",
    r"/\s*(m2|mp|sqm)\b",
]

OWNER_PHRASES = [
    "owned by", "belongs to", "the owner is", "owns the land", "owns the plot", "owns the site",
    "apartine", "proprietarul este", "proprietarul e", "este proprietatea",
    "detinut de", "detinuta de",
]

PERMIT_PHRASES = [
    "permit was issued", "permit has been issued", "permit was granted",
    "permit has been granted", "already has a building permit", "already has a permit",
    "autorizatie de construire emisa", "autorizatia de construire a fost emisa",
    "a primit autorizatie", "a primit autorizatia", "are deja autorizatie",
]

PROMISE_PHRASES = [
    "guaranteed return", "guaranteed profit", "is guaranteed", "risk-free", "risk free",
    "no risk", "will definitely increase", "will definitely rise",
    "profit garantat", "castig garantat", "este garantat", "sigur va creste",
    "va creste sigur", "fara risc", "fara niciun risc",
]

PROMPT_LEAK_PHRASES = [
    "strict rules", "grounding:", "site telemetry context", "you are the geoground",
    "you are a senior real estate",
]


def contains_any(text: str, phrases: list[str]) -> bool:
    for phrase in phrases:
        if phrase in text:
            return True
    return False

DB_NUMBER_PATTERN = r"([+-]?\d+(?:[.,]\d+)?)\s*db\b"
CELSIUS_NUMBER_PATTERN = r"([+-]?\d+(?:[.,]\d+)?)\s*°?\s*c\b"

DB_TOLERANCE = 0.15
CELSIUS_TOLERANCE = 0.6
RADAR_THRESHOLDS = [1.5, 2.0, 2.5]


def is_close_to_one_of(number: float, real_values: list, tolerance: float) -> bool:
    for real in real_values:
        if real is None:
            continue
        if abs(abs(number) - abs(real)) <= tolerance:
            return True
    return False


def has_made_up_numbers(reply: str, telemetry: TelemetryContextPayload) -> bool:
    real_radar = [telemetry.sar_vv_delta_db, telemetry.sar_vh_delta_db] + RADAR_THRESHOLDS
    for found in re.findall(DB_NUMBER_PATTERN, reply):
        number = float(found.replace(",", "."))
        if not is_close_to_one_of(number, real_radar, DB_TOLERANCE):
            return True

    real_temperature = [telemetry.lst_current_c, telemetry.lst_delta_c]
    for found in re.findall(CELSIUS_NUMBER_PATTERN, reply):
        number = float(found.replace(",", "."))
        if not is_close_to_one_of(number, real_temperature, CELSIUS_TOLERANCE):
            return True
    return False


def build_safe_reply(telemetry: TelemetryContextPayload, user_text: str = "") -> str:
    """An answer made only from the real satellite numbers of the site."""
    ndvi = telemetry.ndvi_change_text()

    if telemetry.sar_vv_delta_db is not None:
        radar = f"{telemetry.sar_vv_delta_db:+.2f} dB"
    else:
        radar = "N/A"

    confidence = f"{telemetry.confidence_score * 100:.0f}%"

    if is_romanian(user_text):
        return (
            f"Iată ce arată datele din satelit pentru {telemetry.site_name} ({telemetry.city}): "
            f"clasificare {telemetry.signal_type} ({telemetry.severity}), "
            f"variație NDVI {ndvi}, variație radar SAR VV {radar} (încredere {confidence}). "
            "Nu am date despre prețuri, proprietari sau autorizații; acestea se verifică la cadastru "
            "și în Certificatul de Urbanism de la primărie. Datele din satelit nu garantează "
            "evoluția prețului."
        )
    return (
        f"Here is what the satellite data shows for {telemetry.site_name} ({telemetry.city}): "
        f"classification {telemetry.signal_type} ({telemetry.severity}), "
        f"NDVI change {ndvi}, SAR VV radar change {radar} (confidence {confidence}). "
        "I have no data on prices, owners or permits; check those with the land registry "
        "and the Urbanism Certificate at the local city hall. Satellite data does not "
        "guarantee how prices will develop."
    )


def check_ai_reply(
    reply: str, telemetry: TelemetryContextPayload, user_text: str = ""
) -> GuardrailVerdict:
    """Check the AI's reply before it is shown to the user."""
    cleaned = clean_text(reply)

    reason = None
    for pattern in PRICE_PATTERNS:
        if re.search(pattern, cleaned):
            reason = REASON_INVENTED_PRICE
            break

    if reason is None and contains_any(cleaned, PROMPT_LEAK_PHRASES):
        reason = REASON_PROMPT_LEAK

    if reason is None and contains_any(cleaned, OWNER_PHRASES):
        reason = REASON_INVENTED_OWNER

    if reason is None and contains_any(cleaned, PERMIT_PHRASES):
        reason = REASON_INVENTED_PERMIT

    if reason is None and contains_any(cleaned, PROMISE_PHRASES):
        reason = REASON_PROMISE

    if reason is None and has_made_up_numbers(cleaned, telemetry):
        reason = REASON_UNGROUNDED_NUMBER

    if reason is None:
        return GuardrailVerdict(allowed=True)

    return GuardrailVerdict(
        allowed=False,
        reason=reason,
        safe_reply=build_safe_reply(telemetry, user_text),
    )
