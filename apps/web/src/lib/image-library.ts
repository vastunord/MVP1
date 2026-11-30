export type LibraryImage = {
  id: string;
  title: string;
  kind: "upload" | "result";
  projectId: string;
  projectName: string;
  renderId: string | null;
  toolId: string | null;
  createdAt: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  favorite: boolean;
};

export type ImageLibraryPage = {
  images: LibraryImage[];
  projects: { id: string; name: string }[];
  total: number;
  page: number;
  pageSize: number;
};
