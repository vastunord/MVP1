// The private provider prompt is assembled at dispatch, outside saved job settings.
export const renderPromptPrefix = [
  "Create a Vastu Nord architectural visualization. Use physically plausible scale, perspective, lighting and material textures.",
  "For a supplied photo or plan, preserve the room envelope, openings, circulation and camera perspective except where the brief explicitly requests a change.",
  "Apply Scandinavian restraint, natural materials and calm composition where consistent with the requested design.",
  "Respect local context, using Norway when unspecified. Show realistic dimensions, access and structural supports without implying permit, engineering or code approval.",
  "Follow the design brief below for the requested transformation and respect its exclusions.",
].join(" ");
