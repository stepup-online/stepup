import { SiteFrame } from "../../../components/site-frame";

export default function PocketLayout({ children }: { children: React.ReactNode }) {
    return <SiteFrame>{children}</SiteFrame>;
}
