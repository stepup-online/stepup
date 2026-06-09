import { SiteFrame } from "../../../components/site-frame";

export default function LensLayout({ children }: { children: React.ReactNode }) {
    return <SiteFrame>{children}</SiteFrame>;
}
