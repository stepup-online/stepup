import { SiteFrame } from "../../../components/site-frame";

export default function MCPServerLayout({ children }: { children: React.ReactNode }) {
    return <SiteFrame>{children}</SiteFrame>;
}
