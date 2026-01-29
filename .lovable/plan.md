
# Fix Multi-line Display for Case Notes

## Problem
When saving case notes with multiple lines, the line breaks and spacing are lost when displayed. The text area input correctly accepts multi-line input, but the display doesn't preserve the formatting.

## Root Cause
The note content is displayed in a standard `<p>` tag which, by default in HTML, collapses all whitespace (including newlines) into single spaces. The newlines are stored correctly in the database but not rendered visually.

## Solution
Add the CSS property `whitespace-pre-wrap` to the note content display element. This will:
- Preserve line breaks (newlines will render as actual line breaks)
- Preserve multiple spaces
- Still wrap text normally at the container edge

## Changes Required

### File: `src/pages/CaseDetail.tsx`

**Line 375** - Update the note content paragraph styling:

```text
Current:
<p className="text-xs sm:text-sm text-muted-foreground break-words">{note.content}</p>

Updated:
<p className="text-xs sm:text-sm text-muted-foreground break-words whitespace-pre-wrap">{note.content}</p>
```

## Technical Details
- `whitespace-pre-wrap`: Preserves whitespace and line breaks, but allows text to wrap at the edge of the container
- Alternative `whitespace-pre-line` would also work (collapses multiple spaces but preserves line breaks)
- `whitespace-pre-wrap` is preferred as it preserves the exact formatting the user typed

## Summary
This is a single CSS class addition that will make multi-line notes display correctly with preserved line breaks and spacing.
