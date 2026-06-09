import { SiteFrame } from "../../../components/site-frame";

export default function BrowserLayout({ children }: { children: React.ReactNode }) {
    return <SiteFrame>{children}</SiteFrame>;
}
