# Adding a new post

No build step required:

1. Create a Markdown file here, e.g. `writing/my-note.md`.
2. Add an entry at the top of `writing/posts.json`:

```json
{
  "slug": "my-note",
  "title": "Short, concrete title",
  "date": "2027-01",
  "topic": "Data Engineering",
  "readTime": "3 min",
  "summary": "One sentence explaining why this note exists.",
  "file": "writing/my-note.md"
}
```

The portfolio automatically renders the post in the **Writing** stop on the dial and links it at `#writing/my-note`.
