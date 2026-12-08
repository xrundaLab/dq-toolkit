import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const local = (part, file = 'docs/index.html') => pathToFileURL(resolve(file)).href + '#' + part;
const primary = 'rgb(112, 64, 216)';
const antBlue = 'rgb(22, 119, 255)';

test('single file runs offline with actual theme switch and button states', async ({ page, context }) => {
  await context.setOffline(true);
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(local('general'));
  const button = page.getByRole('button', { name: '新建稿件' });
  await expect(button).toHaveCSS('background-color', primary);
  await button.hover();
  await expect(button).toHaveCSS('background-color', 'rgb(128, 81, 228)');
  await page.mouse.down();
  await expect(button).toHaveCSS('background-color', 'rgb(93, 50, 185)');
  await page.mouse.up();
  await page.locator('#rd-theme').selectOption('ant');
  await page.mouse.move(0, 0);
  await expect(button).toHaveCSS('background-color', antBlue);
  await expect(page.getByRole('button', { name: '已归档' })).toBeDisabled();
  await page.getByRole('searchbox').fill('任务生成与成果交付');
  await expect(page.locator('[data-page="task"]')).toBeVisible();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('form, overlays, assistant and ProTable operate offline', async ({ page, context }) => {
  await context.setOffline(true);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(local('forms'));
  await page.getByLabel('稿件名称').fill('');
  await page.getByRole('button', { name: '验证草稿' }).click();
  await expect(page.getByText('请输入稿件名称', { exact: true })).toBeVisible();
  await page.getByLabel('稿件名称').fill('新标题');
  await page.getByRole('button', { name: '验证草稿' }).click();
  await expect(page.getByText('示例表单验证通过', { exact: true })).toBeVisible();
  await page.locator('[data-nav="feedback"]').click();
  const opener = page.getByRole('button', { name: '查看确认弹窗' });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
  await page.locator('[data-nav="assistant"]').click();
  await page.getByText('提炼 3 个可视化要点', { exact: true }).click();
  const sender = page.getByPlaceholder('输入修改意图');
  await expect(sender).toHaveValue('提炼 3 个可视化要点');
  await sender.press('Enter');
  await expect(page.locator('[data-preview=assistant]').getByText(/演示反馈/)).toBeVisible();
  await page.locator('[data-nav="pro"]').click();
  const pro = page.locator('[data-preview="editorial-list"]');
  await expect(pro.getByText('亲子对话练习')).toBeVisible();
  await pro.getByRole('textbox', { name: /稿件/ }).fill('亲子');
  await pro.getByRole('button', { name: /查\s*询/ }).click();
  await expect(pro.getByText('家庭 AI 学习指南')).toBeHidden();
  await expect(pro.getByText('亲子对话练习')).toBeVisible();
  await pro.getByRole('button', { name: /重\s*置/ }).click();
  await expect(pro.getByText('家庭 AI 学习指南')).toBeVisible();
  expect(errors).toEqual([]);
});

test('390px workflow preserves existing results, retries and applies independently', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(local('task'));
  await expect(page.getByText('第 3 页素材未就绪', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '仅重试第 3 页' }).click();
  await page.getByRole('button', { name: '停止重试' }).click();
  await expect(page.getByText('已停止重试，原有 5 页继续保留', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '仅重试第 3 页' }).click();
  await expect(page.getByText('第 3 页已补齐', { exact: true })).toBeVisible();
  const apply = page.getByRole('button', { name: '质检后采纳示例' });
  await expect(apply).toBeDisabled();
  await page.getByRole('button', { name: '预览成果' }).click();
  await apply.click();
  await expect(page.getByText('已采纳示例', { exact: true })).toBeVisible();
  await page.locator('[data-nav="foundation"]').click();
  await expect(page.locator('[data-foundation="palette"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('static fallback works without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
  const page = await context.newPage();
  await page.goto(local('example-editorial-list', 'docs/static.html'));
  await expect(page.locator('[data-preview="editorial-list"]').getByText('家庭 AI 学习指南')).toBeVisible();
  await expect(page.locator('[data-preview="generation"]').getByText('第 3 页素材未就绪', { exact: true })).toBeVisible();
  await expect(page.locator('[data-preview="buttons"]').getByRole('button', { name: '新建稿件' })).toHaveCSS('background-color', primary);
  await expect(page.locator('[data-page="agents"]')).toBeVisible();
  await context.close();
});

test('split build opens with its local script and stylesheet', async ({ page, context }) => {
  await context.setOffline(true);
  await page.goto(local('general', 'dist/index.html'));
  await page.locator('#rd-theme').selectOption('ant');
  await expect(page.getByRole('button', { name: '新建稿件' })).toHaveCSS('background-color', antBlue);
});
