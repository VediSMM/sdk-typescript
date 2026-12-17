import assert from "node:assert/strict";
import test from "node:test";

import {
  type PluginDraftRequest,
  type PostConstraintRequest,
  type PostCreateRequest,
  type PostUpdateRequest,
  VediSMM,
  type VkPhotoLayout,
} from "../src/index.js";

test("posts and plugin drafts send layouts at the top level and preserve PATCH omission", async () => {
  const requests: unknown[] = [];
  const sdk = new VediSMM({
    accessToken: "token",
    fetch: async (input, init) => {
      const path = new URL(String(input)).pathname;
      requests.push([init?.method, path, JSON.parse(String(init?.body))]);
      const data = path.endsWith("/preflight")
        ? { vk_photo_layout: "grid", vk_story: true, vk_message_button: true }
        : { id: 7, options: { vk_photo_layout: "grid", vk_story: true, vk_message_button: true } };
      return Response.json({ data });
    },
  });

  const photos: PostConstraintRequest = { account_ids: [2], media_ids: [31, 32], vk_photo_layout: "grid", vk_story: true, vk_message_button: true };
  const draft: PostCreateRequest = { ...photos, title: "Album" };
  const patch: PostUpdateRequest = { vk_photo_layout: "carousel", vk_story: false, vk_message_button: false };
  const plugin: PluginDraftRequest = { ...draft, project_id: "00000000-0000-4000-8000-000000000001" };
  await sdk.posts.checkPostConstraints({ body: photos });
  const created = await sdk.posts.createPostDraft({ body: draft, idempotencyKey: "draft-1" });
  const selected: VkPhotoLayout = created.data.data.options.vk_photo_layout;
  assert.equal(selected, "grid");
  await sdk.posts.updatePostDraft({ path: { id: 7 }, body: { title: "New" }, ifMatch: '"1"' });
  await sdk.posts.updatePostDraft({ path: { id: 7 }, body: patch, ifMatch: '"2"' });
  await sdk.pluginPublications.createPluginPublicationDraft({ body: plugin, idempotencyKey: "plugin-1" });
  const preview = await sdk.pluginPublications.preflightPluginPublication({
    path: { id: 8 }, body: { action: "publish" },
  });
  const reviewed: VkPhotoLayout = preview.data.data.vk_photo_layout;
  assert.equal(created.data.data.options.vk_story, true);
  assert.equal(created.data.data.options.vk_message_button, true);
  assert.equal(preview.data.data.vk_story, true);
  assert.equal(preview.data.data.vk_message_button, true);
  assert.equal(reviewed, "grid");
  assert.deepEqual(requests, [
    ["POST", "/api/v1/posts/constraints", photos],
    ["POST", "/api/v1/posts", draft],
    ["PATCH", "/api/v1/posts/7", { title: "New" }],
    ["PATCH", "/api/v1/posts/7", { vk_photo_layout: "carousel", vk_story: false, vk_message_button: false }],
    ["POST", "/api/v1/plugin-publications/drafts", plugin],
    ["POST", "/api/v1/plugin-publications/8/preflight", { action: "publish" }],
  ]);
});

// @ts-expect-error VK accepts only carousel or grid
const invalid: PostUpdateRequest = { vk_photo_layout: "tiles" };
void invalid;

const checkLayoutInputs = (sdk: VediSMM): void => {
  // @ts-expect-error direct request bodies use the same enum as the exported models
  void sdk.posts.createPostDraft({ body: { vk_photo_layout: "tiles" } });
  // @ts-expect-error plugin drafts also reject unknown layouts
  void sdk.pluginPublications.createPluginPublicationDraft({ body: { vk_photo_layout: "tiles" } });
};
void checkLayoutInputs;
