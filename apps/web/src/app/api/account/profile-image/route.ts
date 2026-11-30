import { savePrivateImage } from "@/server/save-private-image";

export async function POST(request: Request) {
  return savePrivateImage(request, { purpose: "profile" });
}
