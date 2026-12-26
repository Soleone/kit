# __NAME__ release secrets

Everything needed to sign a __NAME__ release. Back this whole folder up (1Password item "__NAME__
release keys"); to restore, put the folder back here as it was. Keep it private: `chmod 700` on
the folder and `chmod 600` on the files.

| File | What | If it's lost |
| --- | --- | --- |
| `updater.key` | Private key that signs desktop updates | Installed apps accept no more updates; each needs a manual install of a build with a new key |
| `updater.password` | Password for `updater.key` | Same as above |
| `updater.key.pub` | Public half; also in the repo's `src-tauri/tauri.conf.json` | Nothing, it can be recreated from the private key |

The release workflow reads them from the GitHub Actions secrets `TAURI_SIGNING_PRIVATE_KEY`
(contents of `updater.key`) and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
