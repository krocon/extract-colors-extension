# Firefox Add-ons (AMO): submission checklist

Package: `extract-colors-firefox-vX.Y.Z.zip` from the GitHub release.

## Store-specific

- [ ] Submitted by the Store publishing workflow (`mode=submit`), metadata from `firefox/amo-metadata.json`
- [ ] Add-on ID `extract-colors@krocon` is final (cannot change later)
- [ ] Screenshots (any size, 1280×800 recommended): `common/screenshots/*.png`
- [ ] Icon comes from the package
- [ ] Privacy policy: paste PRIVACY.md text on AMO
- [ ] Data collection: declared in manifest as "none"
- [ ] License: MIT
- [ ] Source code upload: not required (code is not minified or transpiled)
- [ ] Note: no color picker in Firefox (EyeDropper API not available), do not mention it in the Firefox listing

## Common items (all from `store-assets/common/description.md`)

- [ ] Product name: Extract Colors DevTool
- [ ] Short description
- [ ] Detailed description
- [ ] Category
- [ ] Keywords / tags
- [ ] Support URL: https://github.com/krocon/extract-colors-extension/issues
- [ ] Privacy policy URL: https://github.com/krocon/extract-colors-extension/blob/main/PRIVACY.md
- [ ] Support e-mail: TODO(Marc)
- [ ] Permission justifications
- [ ] Data / privacy declaration: no data collected
- [ ] Test instructions for reviewers
- [ ] Release notes
