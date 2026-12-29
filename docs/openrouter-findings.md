# OpenRouter findings

Made by `npm run openrouter:probe` on 2026-12-29.

## Decision for P1.1

Decided on 2026-12-29. Running the probe again overwrites this file, so copy this part first.

- **API:** Responses. Both APIs give live text, sources and the real cost. Only Responses documents web search as a server tool, and it has clear events for a finished, a cut and a failed answer.
- **Web search:** the Exa engine with fixed limits: 1 search, 3 results, 2,000 characters for each result, $0.007. The default engine put up to 21,676 tokens in one call, so a replica cost $0.03-0.06 and had no known maximum.
- **Thinking:** low effort, and room for it above the word limit. Gemini 4 Hydrogen used all 2,000 tokens for thinking with search and gave no text.
- **Cost:** about $0.001-0.014 for a replica without search. The cost with Exa is not measured yet: `npm run debate:try` shows it.

## Results

| Model | API | Search | Sources | Words | Tokens in / out | Cost | First text, ms | Total, ms | Error |
|---|---|---|---|---|---|---|---|---|---|
| anthropic/claude-sonnet-5.6 | responses | no | 0 | 160 | 75 / 555 | $0.00570 | 3478 | 4680 |  |
| anthropic/claude-sonnet-5.6 | chat | no | 0 | 155 | 75 / 509 | $0.00524 | 3392 | 4514 |  |
| anthropic/claude-sonnet-5.6 | responses | yes | 1 | 151 | 21676 / 519 | $0.05854 | 6162 | 6246 |  |
| anthropic/claude-sonnet-5.6 | chat | yes | 1 | 136 | 21676 / 513 | $0.05848 | 5199 | 5219 |  |
| openai/gpt-6.2-sol | responses | no | 0 | 101 | 62 / 122 | $0.00134 | 979 | 2534 |  |
| openai/gpt-6.2-sol | chat | no | 0 | 106 | 62 / 127 | $0.00139 | 833 | 3031 |  |
| openai/gpt-6.2-sol | responses | yes | 1 | 108 | 12594 / 256 | $0.04000 | 5215 | 7771 |  |
| openai/gpt-6.2-sol | chat | yes | 1 | 105 | 14783 / 305 | $0.03408 | 4644 | 6464 |  |
| google/gemini-4-hydrogen | responses | no | 0 | 141 | 92 / 1846 | $0.01398 | 11681 | 12423 |  |
| google/gemini-4-hydrogen | chat | no | 0 | 121 | 92 / 1725 | $0.01308 | 9554 | 9937 |  |
| google/gemini-4-hydrogen | responses | yes | 0 | 0 | 4065 / 2143 | $0.02917 | - | 15496 |  |
| google/gemini-4-hydrogen | chat | yes | 3 | 0 | 3992 / 2149 | $0.02911 | - | 14807 |  |

## Events of the calls with web search

### anthropic/claude-sonnet-5.6, responses

- `response.created`: 1
- `response.in_progress`: 1
- `response.output_item.added`: 4
- `response.output_item.done`: 4
- `response.content_part.added`: 2
- `response.reasoning_text.delta`: 1
- `response.reasoning_text.done`: 1
- `response.content_part.done`: 2
- `response.output_text.delta`: 65
- `response.output_text.annotation.added`: 1
- `response.output_text.done`: 1
- `response.completed`: 1

First event with a source:

```json
{
  "type": "response.output_text.annotation.added",
  "output_index": 3,
  "item_id": "msg_tmp_hxpsrouw2yd",
  "content_index": 0,
  "annotation_index": 0,
  "annotation": {
    "type": "url_citation",
    "url": "https://www.bizjournals.com/bizjournals/news/2026/12/23/workers-boundaries-remote-hybrid-ai-doomscroll.html",
    "title": "Remote work remains non-negotiable for many workers - The Business Journals",
    "start_index": 0,
    "end_index": 0,
    "content": "A new FlexJobs report finds 58% of workers want fully remote jobs and 38% want hybrid."
  },
  "sequence_number": 27
}
```

### anthropic/claude-sonnet-5.6, chat

- `chat.completion.chunk`: 65

First event with a source:

```json
{
  "id": "gen-1798575250-zhPKuzv8RDQQFGGAPTu7",
  "object": "chat.completion.chunk",
  "created": 1798575250,
  "model": "anthropic/claude-sonnet-5.6",
  "provider": "Claude Platform on AWS",
  "choices": [
    {
      "index": 0,
      "delta": {
        "content": "",
        "role": "assistant",
        "annotations": [
          {
            "type": "url_citation",
            "url_citation": {
              "url": "https://www.bizjournals.com/bizjournals/news/2026/12/23/workers-boundaries-remote-hybrid-ai-doomscroll.html",
              "title": "Remote work remains non-negotiable for many workers - The Business Journals",
              "start_index": 0,
              "end_index": 0,
              "content": "A new FlexJobs report finds 58% of workers want fully remote jobs and 38% want hybrid."
            }
          }
        ]
      },
      "finish_reason": null,
      "native_finish_reason": null
    }
  ]
}
```

### openai/gpt-6.2-sol, responses

- `response.created`: 1
- `response.in_progress`: 1
- `response.output_item.added`: 3
- `response.web_search_call.in_progress`: 2
- `response.web_search_call.searching`: 2
- `response.web_search_call.completed`: 2
- `response.output_item.done`: 3
- `response.content_part.added`: 1
- `response.output_text.delta`: 16
- `response.output_text.annotation.added`: 1
- `response.output_text.done`: 1
- `response.content_part.done`: 1
- `response.completed`: 1

First event with a source:

```json
{
  "type": "response.output_text.annotation.added",
  "output_index": 2,
  "item_id": "msg_tmp_61eyqvteq2b",
  "content_index": 0,
  "annotation_index": 0,
  "annotation": {
    "type": "url_citation",
    "url": "https://www.flexjobs.com/blog/post/future-of-remote-work-trends-report?trk=article-ssr-frontend-pulse_little-text-block",
    "title": "The Future of Remote Work: 2027 Trends Report | FlexJobs",
    "start_index": 249,
    "end_index": 386
  },
  "sequence_number": 24
}
```

### openai/gpt-6.2-sol, chat

- `chat.completion.chunk`: 24

First event with a source:

```json
{
  "id": "gen-1798575269-0P6lYGUH58sKuL4FIzdu",
  "object": "chat.completion.chunk",
  "created": 1798575269,
  "model": "openai/gpt-6.2-sol",
  "provider": "OpenAI",
  "choices": [
    {
      "index": 0,
      "delta": {
        "content": "",
        "role": "assistant",
        "annotations": [
          {
            "type": "url_citation",
            "url_citation": {
              "url": "https://www.flexjobs.com/blog/post/future-of-remote-work-trends-report?trk=article-ssr-frontend-pulse_little-text-block",
              "title": "The Future of Remote Work: 2027 Trends Report | FlexJobs",
              "start_index": 437,
              "end_index": 574
            }
          }
        ]
      },
      "finish_reason": null,
      "native_finish_reason": null
    }
  ]
}
```

### google/gemini-4-hydrogen, responses

- `response.created`: 1
- `response.in_progress`: 1
- `response.output_item.added`: 7
- `response.output_item.done`: 7
- `response.content_part.added`: 1
- `response.reasoning_text.delta`: 8
- `response.reasoning_text.done`: 1
- `response.content_part.done`: 1
- `response.incomplete`: 1

First event with a source:

```json
none
```

### google/gemini-4-hydrogen, chat

- `chat.completion.chunk`: 10

First event with a source:

```json
{
  "id": "gen-1798575313-XqMNL08YRZESDgT1BaiR",
  "object": "chat.completion.chunk",
  "created": 1798575313,
  "model": "google/gemini-4-hydrogen",
  "provider": "Google",
  "choices": [
    {
      "index": 0,
      "delta": {
        "content": "",
        "role": "assistant",
        "annotations": [
          {
            "type": "url_citation",
            "url_citation": {
              "url": "https://www.newyorkfed.org/medialibrary/media/research/staff_reports/sr1211.pdf",
              "title": "Remote Work from the Office",
              "start_index": 0,
              "end_index": 0,
              "content": "## Abstract\n\nRoughly half of in-office days are spent entirely on Zoom calls or doing solo work according to a new survey of college-educated Americans. These workers commute in just to work remotely from the office. Existing measures of remote work that focus solely on working from home miss up to three quarters of its true prevalence. We use a collage of data to unpack the drivers of working remotely from the office. The biggest driver is geographic distance, which causes teammates to work in different offices or fully\nremotely. Other contributors include non-compliance with in-office policies, poor coordination on in-office days, and a tendency to take Zoom calls rather than booking meeting rooms even\n\n...\n\n**Original Survey.** We conducted an original survey of 2,422 American, full-time,\ncollege-educated workers recruited through the Prolific platform. After limiting to people\nwho passed our data quality checks and took time to complete the survey, the final sam-\nple was 1,835. The final sample’s respondents were 48.6% female, 57.1% White, 14.9%\nBlack, and 76.4% reported that their job could be done remotely if their company allowed\nit. We include workers both with occupations that can be done remotely and those that\ncannot. When we ask about their most recent day in the office, we limit to people whose\nmost recent day was a weekday within the last week to support the most accurate recol-\nlections.\n\n...\n\nSome people reported\n\n...\n\nWe conducted our survey in September 2026, after Labor Day. We think this timing\nyields a conservative estimate of in-office remote work for two reasons. First, many com-\npanies make special pushes for in-office attendance after summer is over. Second, the\nperiod between Labor Day and Thanksgiving likely has less remote work due to holiday\ntravel than other times of the year.\n\n.
```
