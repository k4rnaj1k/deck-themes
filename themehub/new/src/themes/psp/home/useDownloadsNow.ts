// The downloads of Steam and of other plugins, as they are now.
import { useRef } from "react";
import { useDownloads } from "../../../downloads";
import { usePartners } from "../partners";

export interface UseDownloadsNowInput {
  stockLook: boolean;
}

export function useDownloadsNow({ stockLook }: UseDownloadsNowInput) {
  const downloads = useDownloads();
  const { partners, downloads: theirs } = usePartners(stockLook); // other plugins
  const theirsRef = useRef(theirs);
  theirsRef.current = theirs;
  const partnerRows = partners.map(([id, p]) => `${id}:${p.label}:${p.sub ?? ""}`).join("|");
  const downloadsRef = useRef(downloads);
  downloadsRef.current = downloads;
  return { downloads, partners, theirs, theirsRef, partnerRows, downloadsRef };
}
