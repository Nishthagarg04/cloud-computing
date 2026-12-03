import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase.js";

export async function uploadReportPhoto(file: File): Promise<string> {
  const image = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read this photo."));
    reader.readAsDataURL(file);
  });
  const upload = httpsCallable<{ image: string }, { imageUrl: string }>(functions, "uploadReportImage");
  return (await upload({ image })).data.imageUrl;
}
