# Legal document templates

Agreement templates that Prelegal can customise for a user. [`catalog.json`](../catalog.json) in the project root is the index; every other `.md` file here is one template.

## Catalog entries

| Key | Meaning |
|---|---|
| `id`, `name`, `description` | Identify the template and what it is for |
| `type` | `agreement`, `addendum` (supplements another agreement) or `cover-page` |
| `filename` | Template file in this directory |
| `version` | Version stated in the text; `null` if the text doesn't state one |
| `source_url`, `sha256` | Exact upstream file, pinned to a commit, and its checksum |
| `related` | IDs of templates commonly used with this one |
| `fields` | Terms the user or their deal defines, e.g. `Governing Law` |

## Fields

Fields are marked in the text with a span whose class says where the value is defined:

```html
<span class="keyterms_link">Governing Law</span>
```

`sources` holds the class without `_link`: `coverpage`, `keyterms`, `orderform`, `businessterms` or `sow`. Possessives and plurals (`Customer’s`, `Deliverables`) are listed under one field name. The Mutual NDA cover page uses `[square brackets]` and checkboxes instead, so its `fields` list is empty.

## Known gaps

- Upstream only publishes a cover page in Markdown for the Mutual NDA. The other templates are standard terms only, so the app must collect and present their field values itself.
- The Mutual NDA cover page refers to Standard Terms version 1.0, but the standard terms published beside it are version 1.1. The app in `frontend/` updates the reference in the NDAs it generates.

## Editing

Don't edit the template files: they are exact upstream copies. Customise a copy at runtime. After updating from upstream, update `../catalog.json` and run this from the project root:

```console
python3 -m unittest discover tests
```

## License

Everything in this directory is under CC BY 4.0; see [`LICENSE.txt`](LICENSE.txt). The templates are by [Common Paper](https://commonpaper.com), used unmodified under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The repository's MIT license does not cover them. Documents generated from them must keep the attribution and say that changes were made.

These templates are not legal advice.
