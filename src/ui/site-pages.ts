import about from '../../content/about.json' with { type: 'json' };
import { storedData } from './storage-keys.ts';

const repo = 'https://github.com/JRAnalyst14/Assemblies';
const link = (text: string, href: string) => '<a href="' + href + '" rel="noopener noreferrer">' + text + '</a>';

export const faq = [
  ['What is Assemblies?', 'Assemblies is a collection of step-by-step tutorials. Place parts to see how something fits together or works.'],
  ['Is it free? Do I need an account?', 'Assemblies is free to use and requires no sign-up.'],
  ['Where is my progress saved?', 'Progress is saved in this browser. Use Profile to export a copy or import progress from another browser.'],
  ['Can I use it on my phone?', 'Yes. Tap a part to select it, then tap its slot to place it.'],
  ['How do I report an error?', 'Open Contribute to find the GitHub issue links, including a separate form for sign errors.'],
  ['How can I contribute?', 'You can suggest a lesson or help improve the site. Start on the Contribute page.'],
  ['What licence does the project use?', 'The project uses the MIT licence. The repository lists notices for third-party materials.'],
  ['What do the labels on sign drawings mean?', '“Draft, not reviewed” marks a draft drawing. “Checked against the chart” means the author compared the drawing with a public chart. These labels carry no Deaf-signer review.'],
] as const;

export const sitePages: Record<string, { title: string; description: string; body: string }> = {
  faq: {
    title: 'FAQ', description: 'Answers about lessons, saved progress, and how to contribute.',
    body: faq.map(([question, answer]) => '<details class="tutorial-card"><summary>' + question + '</summary><p>' + answer + '</p></details>').join(''),
  },
  privacy: {
    title: 'Privacy', description: 'What this browser stores when you use Assemblies.',
    body: '<p>Assemblies has no accounts, cookies or analytics code. Fonts are served with the site.</p>' +
      '<h2>What this site stores</h2><dl>' + storedData.map(([key, purpose]) => '<dt><code>' + key + '</code></dt><dd>' + purpose + '</dd>').join('') +
      '</dl><p>Progress and profile stay in this browser. Reset in Profile clears them. Browser site settings let you clear all saved preferences.</p>' +
      '<p>GitHub Pages hosts the site and GitHub may log requests under its own policy. ' +
      link('GitHub privacy statement', 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement') +
      '.</p><p>Report links open GitHub.</p>',
  },
  contribute: {
    title: 'Contribute', description: 'Report a mistake, suggest a lesson, or contribute to Assemblies.',
    body: '<h2>Report an error</h2><p>Include the lesson name, the step and what you expected to see.</p><ul><li>' +
      link('Report an error', repo + '/issues/new?labels=bug') + '</li><li>' +
      link('Report a sign error', repo + '/issues/new?template=sign-accuracy.yml') + '</li></ul><h2>Suggest a lesson</h2>' +
      '<p>Tell us what someone could build and what they would learn. ' + link('Suggest a lesson', repo + '/issues/new?labels=enhancement') +
      '.</p><h2>Make a change</h2><p>Read the ' + link('contributor guide', repo + '/blob/main/CONTRIBUTING.md') + ' to get started.</p>',
  },
};
const escape = (text: string) => text.replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const links = about.links as { name: string; url: string }[];
function validLink(url: string) {
  try { return ['https:', 'http:'].includes(new URL(url).protocol); } catch { return false; }
}
export const aboutReady = [about.name, about.role, about.bio, about.whyIBuiltIt, about.howIUsedCodex]
  .every((value) => typeof value === 'string' && value.trim()) && links.length > 0 &&
  links.every(({ name, url }) => typeof name === 'string' && name.trim() && validLink(url));
if (aboutReady) sitePages.about = {
  title: 'About', description: about.bio,
  body: [about.name, about.role, about.whyIBuiltIt, about.howIUsedCodex].map((value) => '<p>' + escape(value) + '</p>').join('') +
    '<ul>' + links.map(({ name, url }) => '<li>' + link(escape(name), escape(url)) + '</li>').join('') + '</ul>',
};
export function sitePageMarkup(id: string) {
  const page = sitePages[id];
  return page ? '<h1 tabindex="-1">' + page.title + '</h1><p>' + escape(page.description) + '</p><div>' + page.body + '</div>' : '';
}
