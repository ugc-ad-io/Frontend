import fs from 'fs';
import path from 'path';

// The trigger's reset loads after the card styles. At class strength it wiped the white
// name panel on creator cards, so it must stay inside :where() (zero specificity).
test('the profile trigger reset cannot override the class a card passes in', () => {
  const css = fs.readFileSync(path.join(__dirname, 'creator-profile-link.css'), 'utf8');
  expect(css).toContain(':where(.ugc-profile-trigger){');
  expect(css).not.toMatch(/(^|[},\s])\.ugc-profile-trigger\s*\{/);
});
