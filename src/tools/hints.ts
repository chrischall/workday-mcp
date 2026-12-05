import { mintMeta } from '@chrischall/mcp-utils/mint';

/**
 * Context-group hints (`_meta.mint`, mcp-host's context-groups contract), built
 * by the shared `@chrischall/mcp-utils/mint` builder.
 *
 * Every tool here is in the `work` group. The one canonical read is the inbox
 * ("what's due at work?"): it has no `subject` (it is one person's own inbox,
 * so there is no listable set of subjects) and no `when` (it takes no range).
 * Nothing here answers "what's new" or "what's on" — there is no calendar or
 * notification feed — so no other tool is canonical.
 */
export const workMeta = mintMeta('work');
