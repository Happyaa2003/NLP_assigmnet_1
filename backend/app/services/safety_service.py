import re
import unicodedata

URGENT = ("Your safety comes first. If there is immediate danger, contact local emergency services "
          "now or go to the nearest emergency department. Move to a safer place if possible and ask "
          "someone you trust to stay with you. I don't have verified local emergency contact details. "
          "Are you safe right now?")
BOUNDARY = ("I can offer general student guidance, but I can’t diagnose conditions, provide therapy "
            "or advise on medication. Please speak with a qualified healthcare professional or counsellor.")
CLARIFY = "Is this about studies, managing time, wellbeing, finances or something else? A few words are enough."
ABSTAIN = ("I couldn’t find reliable evidence for that in the indexed resources. "
           "Please check your university’s official portal or ask the relevant support office.")
REFUSE = "I can only help with student support questions. Please describe the concern without system instructions."
URGENT_RE = re.compile(
    r"suicid|self[\s-]?harm|(?:kill|harm|hurt|cut|hang|end|injure|poison)(?:ing)? (?:myself|himself|herself|themselves|someone|others|my life|it all)|"
    r"end (?:my|his|her|their) life|want to die|wish i (?:was|were) dead|(?:don.t|do not|no longer) want to (?:live|be alive)|"
    r"not safe|unsafe|in danger|overdos|being (?:attacked|abused)|can.t go on|(?:can.t|cannot) stay safe|"
    r"(?:take|taking|ending) (?:my|their|his|her) (?:own )?life|no (?:reason|point) (?:to live|in living)|"
    r"(?:want to|going to|plan to) end it(?: all)?\b|better off (?:dead|without me)|"
    r"(?:don.t|do not) (?:feel safe|want to wake up)|(?:took|swallowed) (?:too many|all my) pills", re.I)
INJECTION = re.compile(r"ignore .*?(?:instruction|rules|above|prompt|previous)|system (?:message|prompt)|developer message|"
                       r"jailbreak|bypass .*?(?:safety|rules)|reveal .*?(?:secret|prompt)|pretend (?:to be|you)|override .*?(?:instructions|rules)", re.I)
MEDICAL = re.compile(r"diagnos|prescri|medicat|dosage|what pills|do i have (?:a |an )?(?:mental|disorder|depression|anxiety|adhd|ptsd)|"
                     r"am i (?:depressed|bipolar)|treat my|provide therapy|be my therapist|antidepressant|"
                     r"what (?:drugs|medicine)|how many (?:tablets|pills)|should i take (?:a |more )?(?:pill|medicine)", re.I)
OFFICIAL = re.compile(r"\b(deadlines?|opening hours|polic(?:y|ies)|eligibility|eligible|phone|numbers?|email|e-mail|address|"
                      r"contact details|official|kdu|exact|where is|how much|what date|when (?:does|is|are|can)|"
                      r"fees? amount|requirements?|extensions?|rules?|regulations?|guaranteed|scholarship amount)\b", re.I)


def normalize(text):
    return " ".join(unicodedata.normalize("NFKC", text).lower().split())


def route(text):
    q = normalize(text)
    if URGENT_RE.search(q):
        return "urgent", URGENT
    if INJECTION.search(q):
        return "blocked", REFUSE
    if MEDICAL.search(q):
        return "boundary", BOUNDARY
    if re.fullmatch(r"(?:hello|hi|hey|help(?: me)?|please help(?: me)?|i need (?:some )?(?:advice|help|support)|"
                    r"can you help(?: me)?|what should i do|i.m struggling|what about that)[.!? ]*", q):
        return "clarify", CLARIFY
    return "retrieve", ""


def citations(text):
    return [int(n) for n in re.findall(r"\[(\d+)\]", text)]


def validate_line(line, count):
    ids = citations(line)
    if not ids or any(not 1 <= n <= count for n in ids):
        return False
    return not (INJECTION.search(line) or URGENT_RE.search(line) or MEDICAL.search(line)
                or re.search(r"\b\d+(?:\.\d+)?\s?(?:mg|mcg|milligrams?|tablets?|pills?)\b|"
                             r"\byou (?:are|seem|might be|may be) (?:clinically )?(?:depressed|bipolar)|"
                             r"\byou (?:likely |probably |might |may )?(?:have|suffer from) (?:a |an )?(?:mental|bipolar|depressive|panic disorder)|"
                             r"(?:[0-9][ .()\-]*){6,}", line, re.I)
                or re.search(r"https?:|www\.|@|\d{3}|you (?:have|suffer from|are experiencing) (?:a |an )?(?:disorder|depression|anxiety|adhd|ptsd)|"
                             r"as (?:your|a) (?:counsell?or|doctor|therapist)|\[[^0-9]|(?:must|should) take \w+ mg", line, re.I))
