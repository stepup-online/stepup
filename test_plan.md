1. **Add `aria-live="polite"` to status messages in `apps/web/components/auth/auth-form.tsx`:**
   - Update `<p className="form-note">{message}</p>` to `<p className="form-note" aria-live="polite">{message}</p>`.
   - Update `<p className="form-error">{error}</p>` to `<p className="form-error" aria-live="assertive">{error}</p>`.
2. **Verify changes:**
   - Ensure the modified code passes linting (`pnpm lint`).
3. **Pre-commit steps:**
   - Run `pre_commit_instructions` tool and complete all required pre-commit steps.
4. **Submit changes:**
   - Create a PR with standard Palette title and description formatting.
