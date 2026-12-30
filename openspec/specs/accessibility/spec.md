# accessibility Specification

## Purpose
This capability describes keyboard, screen reader and small screens. See the development plan.

## Requirements

### Requirement: Small screens
Every screen SHALL work at 360 px wide with no sideways scroll, in both languages and themes.

#### Scenario: Phone
- **WHEN** a page opens at 360 px
- **THEN** nothing is wider than the screen

### Requirement: Keyboard
Every action SHALL work with the keyboard, and the focus SHALL stay near the last action.

#### Scenario: Pause
- **WHEN** the pressed button disappears at a pause
- **THEN** the next Tab reaches the next button of the same bar

### Requirement: Screen reader
The page SHALL announce a finished replica and the state of the debate. It SHALL NOT announce live text word by word.

#### Scenario: New replica
- **WHEN** replica 2 is finished
- **THEN** the screen reader gets "Replica 2 is ready."
