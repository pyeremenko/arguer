# Spec Delta

## MODIFIED Requirements

### Requirement: Inputs
The form SHALL ask for a topic, a language, two personas (name, role, point of view, model, web search), the word limit, the number of replicas before a pause and the cost limit. It SHALL start with 33 words, 6 replicas and 33 points ($0.33).

#### Scenario: Valid form
- **WHEN** the user sends a valid form
- **THEN** version 1 is saved and the debate page opens

