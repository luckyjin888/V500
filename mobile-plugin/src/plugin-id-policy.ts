const COMMUNITY_PLUGIN_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const V500_OBSIDIAN_PLUGIN_ID = "cross-platform-manager";

/** Allow valid community IDs, including names containing "obsidian" or ending in "plugin".
 * Only V500 itself is excluded to prevent a batch operation replacing its own runtime.
 */
export function isSafeCommunityPluginId(pluginId: string): boolean {
  return COMMUNITY_PLUGIN_ID.test(pluginId) && pluginId !== V500_OBSIDIAN_PLUGIN_ID;
}
