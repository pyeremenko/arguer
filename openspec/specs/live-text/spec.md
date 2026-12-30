# live-text Specification

## Purpose
How text that is made on the server reaches the browser piece by piece, and how the owner can prove that the host allows it.

## Requirements

### Requirement: Text arrives as it is made
The server SHALL send each piece of live text at once, and no layer SHALL store or collect it.

#### Scenario: One word each second
- **WHEN** a signed-in person starts the live text test
- **THEN** the words appear one by one, about one each second

### Requirement: Clear test result
The test page SHALL say whether the words arrived live or were held back.

#### Scenario: The host holds the text back
- **WHEN** many words arrive together
- **THEN** the page says that the text was held back

#### Scenario: The connection is cut
- **WHEN** the connection ends before the last word
- **THEN** the page says how many words arrived

### Requirement: Stop
The server SHALL stop making text when the browser leaves.

#### Scenario: Stop button
- **WHEN** the person presses "Stop"
- **THEN** no more words arrive and the server ends its work
