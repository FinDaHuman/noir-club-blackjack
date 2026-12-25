# Noir Club design specification

The generated desktop concept establishes a full-bleed, evergreen felt table with no rail, room or figures. Ivory cards and muted brass typography are the focal points. The UI uses open space, not enclosing panels. The controls sit in a translucent dark bottom band.

Tokens: felt #073c2f; deep surface #03251f; ivory #f8f2e6; brass #d7b780; muted #a4b8ac. DM Sans for the wordmark, payout lettering, totals, rule text, labels and controls. Hand totals use tabular numerals. The curved divider sits below the rule text with clear space.

Components: wordmark, utility buttons, dealer hand, curved rules printing, player hands, live session summary, bankroll, tactile chip selectors, action controls, rules dialog and stats drawer. Mobile keeps the same hierarchy with compact top utilities, separate betting row and full-width action controls. The table never scrolls; phones on their side place both hands on one line. Interface text is at least 11px and controls at least 44px, except on screens under 380px tall.

Motion: cards travel from the shoe to their seat, kept inside the table, and totals change only when a card lands. Hole card flips in place. The felt is a separate fixed background layer; every card ancestor allows visible overflow. Card stage never uses a clipping mask or 3D table plane.

Intentional implementation choices: ranks, suits and pip arrangements are code-native for accuracy and accessibility. Chips are code-drawn SVG with moulded edge inserts and printed inlays, so denominations remain crisp; bets are tossed onto the spot, winnings slide in beside the stake and losing stakes are swept away. The generated felt and ornate card-back artwork are production assets. First visits have an empty table. Completed hands move into history when reopening; unfinished hands resume. The dealer peeks with a visible lift and tilt of the face-down card before player decisions, without exposing it. Audio starts on first interaction in accordance with browser playback requirements.
