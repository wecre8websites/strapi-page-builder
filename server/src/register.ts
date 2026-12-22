import type { Core } from '@strapi/strapi';
import { PLUGIN_ID } from './pluginId';
import { addSizes, withoutSizes } from './services/helpers/template/mediaSizes';

const TEMPLATE_UID = `plugin::${PLUGIN_ID}.template`;

const register = ({ strapi }: { strapi: Core.Strapi }) => {
  // register phase
  strapi.admin.services.permission.actionProvider.registerMany([
    {
      section: 'plugins',
      displayName: 'Access Page Builder',
      uid: 'editor.read',
      pluginName: PLUGIN_ID,
    },
    {
      section: 'plugins',
      displayName: 'Edit template content',
      uid: 'editor.edit',
      pluginName: PLUGIN_ID,
    },
    {
      section: 'plugins',
      displayName: 'Add & remove template components',
      uid: 'editor.modify',
      pluginName: PLUGIN_ID,
    },
    {
      section: "settings",
      displayName: "Access the Page Builder settings",
      category: "Page Builder",
      uid: "settings.modify",
      pluginName: PLUGIN_ID,
    }
  ])

  // A template stores only the original's address for each image. Sites also need the smaller versions the media library made,
  // so they are added to the JSON as `sizes` when a site reads a template, and taken out again if a template is written back.
  strapi.documents.use(async (context: any, next: () => Promise<any>) => {
    if (context.uid !== TEMPLATE_UID) return next();
    const { action, params } = context;
    if (["create", "update"].includes(action) && params?.data?.json) params.data.json = withoutSizes(params.data.json);
    const result = await next();
    if (!["findOne", "findFirst", "findMany"].includes(action) || !result) return result;
    // The admin panel (editor, content manager) shows and saves the stored JSON
    if (strapi.requestContext.get()?.state?.auth?.strategy?.name === "admin") return result;
    try {
      // Addresses of a private provider only work once signed
      if (await (strapi.plugin("upload") as any)?.provider?.isPrivate?.()) return result;
      const templates = await addSizes(Array.isArray(result) ? result : [result], (urls) =>
        strapi.db.query("plugin::upload.file").findMany({ where: { url: { $in: urls } }, select: ["url", "width", "formats"] }));
      return Array.isArray(result) ? templates : templates[0];
    } catch (error) {
      strapi.log.error(`[Page Builder] Could not add image sizes to a template: ${(error as Error).message}`);
      return result;
    }
  });
};

export default register;
