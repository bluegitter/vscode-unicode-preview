# unicode-preview

A VS Code extension that shows a readable Chinese preview for unicode-escaped strings  
(e.g. `"\u4e2d\u6587\u540d\u79f0"`) at the end of the line in gray color,  
without modifying the original file content.

---

## Features

- Detects unicode-escaped strings in specific fields such as `desc` and `name`
- Supports both normal YAML fields and list items:
  - `desc: "..."`
  - `- name: "..."`
- Renders the decoded Chinese text as an inline decoration at the end of the line
- Read-only display: **does not change file content**

---


