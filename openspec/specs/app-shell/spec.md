# app-shell Specification

## Purpose
The frame around every page of the site: the header, the interface language and the colour theme.

## Requirements

### Requirement: Interface language
The site SHALL show its interface in English or Russian. On the first visit it SHALL use the browser language if it is one of the two, and English otherwise.

#### Scenario: First visit with a Russian browser
- **WHEN** a person with a Russian browser opens the site for the first time
- **THEN** the interface is in Russian

#### Scenario: First visit with another language
- **WHEN** a person with a German browser opens the site for the first time
- **THEN** the interface is in English

### Requirement: Language choice is kept
The site SHALL let a person switch the interface language and SHALL keep the choice in that browser.

#### Scenario: Switch and reload
- **WHEN** a person switches to Russian and reloads the page
- **THEN** the interface is still in Russian

### Requirement: Complete translations
Every interface text SHALL exist in both languages.

#### Scenario: A text is missing in one language
- **WHEN** a text key exists in only one language file
- **THEN** the unit tests fail

### Requirement: Colour theme
The site SHALL follow the light or dark setting of the device, and SHALL let a person change it.

#### Scenario: Change the theme
- **WHEN** a person on a light device presses the theme button
- **THEN** the page becomes dark and stays dark after a reload
