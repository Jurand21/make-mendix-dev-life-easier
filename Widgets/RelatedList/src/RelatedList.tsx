import { ReactElement } from "react";
import { RelatedListContainerProps } from "../typings/RelatedListProps";
import { RelatedCell } from "./components/RelatedCell";
import "./ui/RelatedList.scss";

export function RelatedList(props: RelatedListContainerProps): ReactElement {
    return <RelatedCell {...props} />;
}
