const { test, expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
// No lifecycle operations belong in this proof: provisioning is separate.

// All administrative fixture operations are confined to the dedicated browser DB.
function php(code) {
  if (process.env.LINKS_RESOURCES_TEST_ENV !== '1' || process.env.LINKS_RESOURCES_TEST_DB !== 'tests_links_resources_e2e') throw new Error('Dedicated E2E database required');
  const guard = 'if (DB_NAME !== "tests_links_resources_e2e" || $GLOBALS["wpdb"]->prefix !== "e2e_") { throw new Exception("Unsafe database"); } ';
  return execFileSync('podman', ['--connection', 'links-resources-tests', 'exec', 'links-resources-test-web', 'php', '/tools/wp-cli.phar', '--allow-root', '--path=/wordpress', 'eval', guard + code], { encoding: 'utf8', timeout: 30000 }).trim();
}
const rows = () => JSON.parse(php('echo wp_json_encode((new Links_Resources_Library())->search());'));
const item = (changes = {}) => ({ text: 'Risorsa', url: 'https://external.invalid/articolo', source: 'Fonte', saveToLibrary: false, ...changes });
let ids = [];
async function editor(page, id) {
  await page.goto(`/wp-admin/post.php?post=${id}&action=edit`);
  await page.waitForFunction(() => window.wp?.data?.select('core/editor')?.getCurrentPostId());
  await page.waitForFunction(() => !!window.wp?.blocks?.getBlockType('links-resources/list'), null, { timeout: 10000 });
  await page.evaluate(() => {
    const ui = wp.data.select('core/edit-post');
    if (ui.isFeatureActive('welcomeGuide')) wp.data.dispatch('core/edit-post').toggleFeature('welcomeGuide');
    wp.data.dispatch('core/edit-post').openGeneralSidebar('edit-post/block');
  });
}
async function canvas(page) {
  await page.waitForTimeout(100);
  return page.frame({ name: 'editor-canvas' }) || page;
}
async function fixture(page, attributes) {
  await page.evaluate((attrs) => {
    const blocks = attrs.map((a) => wp.blocks.createBlock('links-resources/list', a));
    wp.data.dispatch('core/block-editor').resetBlocks(blocks);
    wp.data.dispatch('core/block-editor').selectBlock(blocks[0].clientId);
  }, attributes);
  const frame = await canvas(page);
  await expect(frame.locator('.wp-block-links-resources-list')).toHaveCount(attributes.length);
  return frame;
}
async function save(page, status) {
  return page.evaluate(async (nextStatus) => {
    if (nextStatus) wp.data.dispatch('core/editor').editPost({ status: nextStatus });
    await wp.data.dispatch('core/editor').savePost({ isAutosave: false });
    return { error: wp.data.select('core').getLastEntitySaveError('postType', 'page', wp.data.select('core/editor').getCurrentPostId()), content: wp.data.select('core/editor').getCurrentPost().content };
  }, status);
}
function createPage() {
  const id = Number(php('echo wp_insert_post(["post_type"=>"page","post_status"=>"draft","post_title"=>"Links E2E ' + Date.now() + '"]);'));
  ids.push(id);
  return id;
}

test.beforeAll(() => {
  // Refuse to prove an older deployed build against newer local sources.
  const files = ['links-resources.php', 'package.json', 'package-lock.json', 'babel.config.js'];
  for (const dir of ['src', 'includes']) for (const file of readdirSync(dir)) files.push(`${dir}/${file}`);
  const expected = Object.fromEntries(files.map((file) => [file, createHash('sha256').update(readFileSync(file)).digest('hex')]));
  const actual = JSON.parse(php('$r=[]; foreach (' + JSON.stringify(files).replace(/^\[/, 'array(').replace(/\]$/, ')') + ' as $f) { $r[$f]=hash_file("sha256", WP_PLUGIN_DIR . "/links-resources/" . $f); } echo wp_json_encode($r);'));
  expect(actual).toEqual(expected);
});
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => console.log('BROWSER ERROR:', error.message));
  php('global $wpdb; $wpdb->query("DELETE FROM {$wpdb->prefix}links_resources_library");');
  await page.goto('/wp-login.php');
  await page.getByLabel('Username or Email Address').fill('lr-test-admin');
  await page.getByLabel('Password', { exact: true }).fill('disposable-browser-only');
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL(/wp-admin/);
});
test.afterEach(() => {
  for (const id of ids) php(`wp_delete_post(${id}, true);`);
  ids = [];
});

test('persists independent blocks, incomplete rows, order and flags; navigates safely without remote prefill', async ({ page, context }) => {
  const id = createPage();
  await editor(page, id);
  const frame = await fixture(page, [ { title: 'Prima', items: [item({ saveToLibrary: true }), item({ text: '', source: '' }), item({ text: '<img src=x onerror="window.lrInjected=1">', source: '<script>window.lrInjected=1</script>' })] }, { title: 'Seconda', openInNewTab: true, items: [item({ text: 'Nuova scheda', url: 'https://external.invalid/nuova' })] } ]);
  let remote = 0;
  await context.route('https://external.invalid/**', (route) => { remote++; return route.fulfill({ contentType: 'text/html', body: 'Destination' }); });
  const blocks = frame.locator('.wp-block-links-resources-list');
  await blocks.nth(0).getByRole('button', { name: 'Precompila da URL — link 1' }).click();
  await expect(blocks.nth(0).getByLabel('Testo — link 1', { exact: true })).toHaveValue('Articolo');
  expect(remote).toBe(0);
  await blocks.nth(0).getByLabel('Titolo del blocco').fill('Titolo indipendente');
  await expect(blocks.nth(1).getByLabel('Titolo del blocco')).toHaveValue('Seconda');
  const result = await save(page, 'publish');
  expect(result.error).toBeFalsy();
  expect(rows().total).toBe(1);
  await editor(page, id);
  const reopened = (await canvas(page)).locator('.wp-block-links-resources-list');
  await expect(reopened.nth(0).getByLabel('Testo — link 2', { exact: true })).toHaveValue('');
  await expect(reopened.nth(0).getByRole('checkbox', { name: 'Salva nella libreria link — link 1' })).toBeChecked();
  await expect(reopened.nth(1).getByLabel('Titolo del blocco')).toHaveValue('Seconda');
  const stored = JSON.parse(php(`echo wp_json_encode(parse_blocks(get_post(${id})->post_content));`)).filter((block) => block.blockName === 'links-resources/list');
  expect(stored[0].attrs.items[0].text).toBe('Articolo');
  expect(stored[1].attrs.openInNewTab).toBe(true);
  await page.goto(`/?page_id=${id}`);
  expect(await page.locator('script[src*="plugins/links-resources"]').count()).toBe(0);
  const lists = page.locator('.wp-block-links-resources-list');
  await expect(lists.nth(0).locator('li')).toHaveCount(2);
  await expect(lists.nth(0).locator('li').nth(1)).toContainText('<script>window.lrInjected=1</script>');
  expect(await lists.locator('img, script').count()).toBe(0);
  expect(await page.evaluate(() => window.lrInjected)).toBeUndefined();
  const same = lists.nth(0).getByRole('link', { name: 'Articolo', exact: true });
  await expect(same).not.toHaveAttribute('target', '_blank');
  const other = lists.nth(1).getByRole('link', { name: /si apre in una nuova scheda/ });
  await expect(other).toHaveAttribute('rel', 'noopener noreferrer');
  const popupPromise = page.waitForEvent('popup');
  await other.focus(); await page.keyboard.press('Enter');
  const popup = await popupPromise;
  await popup.waitForLoadState();
  expect(await popup.evaluate(() => window.opener)).toBeNull();
  await popup.close();
  await same.focus(); await page.keyboard.press('Enter');
  await expect(page).toHaveURL('https://external.invalid/articolo');
});

test('reuses the library through accessible search and pagination as independent copies', async ({ page }) => {
  const a = createPage();
  await editor(page, a);
  await fixture(page, [{ title: 'Pagina A', items: [item({ text: 'Originale A', saveToLibrary: true })] }]);
  expect((await save(page)).error).toBeFalsy();
  expect(rows().total).toBe(1);
  php('for ($i=0;$i<25;$i++) { (new Links_Resources_Library())->insert(["text"=>"Catalogo ".$i,"url"=>"https://catalog.invalid/".$i,"source"=>"Archivio"]); }');
  const b = createPage();
  await editor(page, b);
  const frame = await fixture(page, [{ title: 'Pagina B', openInNewTab: true, items: [] }]);
  await page.evaluate(() => {
    window.lrAnnouncements = [];
    new MutationObserver(() => { for (const el of document.querySelectorAll('.a11y-speak-region')) if (el.textContent) window.lrAnnouncements.push(el.textContent); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const trigger = frame.getByRole('button', { name: 'Aggiungi dalla libreria' });
  await trigger.focus(); await page.keyboard.press('Enter');
  const modal = page.getByRole('dialog', { name: 'Libreria link' });
  await expect(modal.getByLabel('Cerca nella libreria link')).toBeFocused();
  await expect(modal.locator('tbody tr')).toHaveCount(20);
  await modal.getByRole('button', { name: 'Successiva' }).click();
  await expect(modal.locator('tbody tr')).toHaveCount(6);
  await modal.getByLabel('Cerca nella libreria link').fill('Assente');
  await expect(modal.getByText('Nessun risultato nella libreria.')).toBeVisible();
  await modal.getByLabel('Cerca nella libreria link').fill('Originale A');
  const select = modal.getByRole('button', { name: /^Inserisci Originale A/ });
  await select.focus(); await page.keyboard.press('Enter');
  await expect(modal).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.lrAnnouncements.join(' '))).toContain('Risorsa aggiunta al blocco.');
  await expect(frame.getByRole('checkbox', { name: 'Salva nella libreria link — link 1' })).not.toBeChecked();
  await frame.getByLabel('Testo — link 1', { exact: true }).fill('Copia B');
  expect((await save(page)).error).toBeFalsy();
  expect(rows().total).toBe(26);
  await frame.getByRole('checkbox', { name: 'Salva nella libreria link — link 1' }).check();
  expect(rows().total).toBe(26);
  expect((await save(page)).error).toBeFalsy();
  expect(rows().total).toBe(27);
  const original = JSON.parse(php(`echo wp_json_encode(parse_blocks(get_post(${a})->post_content)[0]['attrs']);`));
  expect(original.items[0].text).toBe('Originale A');
  const copy = JSON.parse(php(`echo wp_json_encode(parse_blocks(get_post(${b})->post_content)[0]['attrs']);`));
  expect(copy.openInNewTab).toBe(true);
  expect(copy.items[0].text).toBe('Copia B');
  expect(copy.items[0]).not.toHaveProperty('id');
});

test('autosave, closing without explicit save and revision creation never export independently', async ({ page }) => {
  const id = createPage();
  await editor(page, id);
  await fixture(page, [{ items: [item({ text: 'Solo autosave', saveToLibrary: true })] }]);
  expect(rows().total).toBe(0);
  const autosaveRequest = page.waitForRequest((request) => request.url().includes('/autosaves') && request.method() === 'POST');
  await page.evaluate(async () => { await wp.data.dispatch('core/editor').savePost({ isAutosave: true }); });
  const request = await autosaveRequest;
  expect(request.headers()['x-links-resources-export']).toBeUndefined();
  expect(rows().total).toBe(0);
  page.on('dialog', (dialog) => dialog.accept());
  await editor(page, id);
  expect(rows().total).toBe(0);
  await fixture(page, [{ items: [item({ text: 'Salvata', saveToLibrary: true })] }]);
  expect((await save(page, 'publish')).error).toBeFalsy();
  expect(rows().total).toBe(1);
  php(`wp_update_post(['ID'=>${id}, 'post_content'=>get_post(${id})->post_content . ' revision']); wp_save_post_revision(${id});`);
  expect(Number(php(`echo count(wp_get_post_revisions(${id}));`))).toBeGreaterThan(0);
  expect(rows().total).toBe(1);
});

test('a library outage preserves the page and public rendering, retry works without edits, invalid rows are reported', async ({ page, context }) => {
  const id = createPage();
  await editor(page, id);
  let frame = await fixture(page, [{ title: 'Disponibile senza libreria', items: [item({ saveToLibrary: true })] }]);
  php('global $wpdb; $wpdb->query("DROP TABLE {$wpdb->prefix}links_resources_library");');
  try {
    const result = await save(page, 'publish');
    expect(result.error).toBeFalsy();
    await expect(page.locator('.components-notice__content').filter({ hasText: /Pagina salvata, ma alcune risorse/ })).toBeVisible();
    await expect(frame.getByRole('checkbox', { name: 'Salva nella libreria link — link 1' })).toBeChecked();
    const publicPage = await context.newPage();
    await publicPage.goto(`/?page_id=${id}`);
    await expect(publicPage.locator('.wp-block-links-resources-list li')).toHaveText('Risorsa (Fonte)');
    await publicPage.close();
    expect(php(`echo get_post_status(${id});`)).toBe('publish');
    await frame.getByRole('button', { name: 'Aggiungi dalla libreria' }).click();
    await expect(page.getByRole('dialog').getByText('Impossibile leggere la libreria. Riprova.')).toBeVisible();
  } finally { php('links_resources_install_library();'); }
  const picker = page.getByRole('dialog');
  await picker.getByRole('button', { name: 'Riprova' }).click();
  await expect(picker.getByText('Nessun risultato nella libreria.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await expect(frame.getByLabel('Testo — link 1', { exact: true })).toHaveValue('Risorsa');
  await page.getByRole('button', { name: 'Salva di nuovo la pagina' }).click();
  await expect.poll(() => rows().total).toBe(1);
  frame = await fixture(page, [{ items: [item({ saveToLibrary: true }), item({ text: '', source: '', saveToLibrary: true })] }]);
  expect((await save(page)).error).toBeFalsy();
  expect(rows().total).toBe(1);
  await expect(page.locator('.components-notice__content').filter({ hasText: /Le voci incomplete non sono state esportate/ })).toBeVisible();
  await expect(frame.getByRole('checkbox', { name: 'Salva nella libreria link — link 2' })).toBeChecked();
});

test('anonymous HTTP clients cannot read the library or alter native documents', async ({ playwright }) => {
  const id = createPage();
  const api = await playwright.request.newContext({ baseURL: 'http://localhost:8889' });
  try {
    const read = await api.get('/wp-json/links-resources/v1/links');
    expect(read.status()).toBe(401);
    expect(await read.json()).not.toHaveProperty('items');
    const write = await api.post(`/wp-json/wp/v2/pages/${id}`, { data: { content: 'Unauthorized replacement' }, headers: { 'X-WP-Nonce': 'forged', 'X-Links-Resources-Export': '1' } });
    expect(write.status()).toBe(403);
    expect((await write.json()).code).toBe('rest_cookie_invalid_nonce');
    expect(php(`echo get_post(${id})->post_content;`)).not.toContain('Unauthorized replacement');
    expect(rows().total).toBe(0);
  } finally { await api.dispose(); }
});

test('failed saves do not export and typing during a held save exports only its persisted snapshot', async ({ page }) => {
  const id = createPage();
  await editor(page, id);
  const frame = await fixture(page, [{ items: [item({ text: 'Prima', saveToLibrary: true })] }]);
  const match = `**/wp-json/wp/v2/pages/${id}*`;
  await page.route(match, (route) => ['POST', 'PUT'].includes(route.request().method()) ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'test_failure', message: 'Document save failed' }) }) : route.continue());
  expect((await save(page)).error).toBeTruthy();
  expect(rows().total).toBe(0);
  await expect(frame.getByLabel('Testo — link 1', { exact: true })).toHaveValue('Prima');
  await expect(frame.getByRole('checkbox', { name: 'Salva nella libreria link — link 1' })).toBeChecked();
  await page.unroute(match);
  let release;
  let captured;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route(match, async (route) => {
    if (['POST', 'PUT'].includes(route.request().method())) { captured = route.request().postDataJSON(); await gate; }
    await route.continue();
  });
  await page.evaluate(() => { window.lrPendingSave = wp.data.dispatch('core/editor').savePost({ isAutosave: false }); });
  await expect.poll(() => !!captured).toBe(true);
  await frame.getByLabel('Testo — link 1', { exact: true }).fill('Dopo');
  expect(captured.content).toContain('Prima');
  expect(captured.content).not.toContain('Dopo');
  release();
  await page.evaluate(async () => { await window.lrPendingSave; });
  expect(rows().total).toBe(1);
  expect(rows().items[0].text).toBe('Prima');
  await expect(frame.getByLabel('Testo — link 1', { exact: true })).toHaveValue('Dopo');
  await page.unroute(match);
  expect((await save(page)).error).toBeFalsy();
  expect(rows().total).toBe(2);
  expect(rows().items.map((row) => row.text)).toEqual(['Dopo', 'Prima']);
});
