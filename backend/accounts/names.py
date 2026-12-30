import unicodedata

LONGEST = 30


def is_name(text):
    """Letters in any script, plus what joins them.

    Nobody has to prove an address is theirs to sign up with it, and we email
    it straight away. So a name mustn't be able to carry a link or a message.
    """
    return len(text) <= LONGEST and all(unicodedata.category(ch)[0] in 'LM' or ch in " -'’" for ch in text)


def first_name(user):
    """Only the first word, or nothing if we don't know it. Never the email address."""
    return (user.first_name.split() or [''])[0]


def hello(user):
    name = first_name(user)
    return f'Hello {name},' if name else 'Hello,'
