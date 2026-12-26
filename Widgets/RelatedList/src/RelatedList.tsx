import { ReactElement } from "react";
import { RelatedListContainerProps } from "../typings/RelatedListProps";
import { RelatedCell } from "./components/RelatedCell";
import "./ui/RelatedList.scss";

/** The cell widget for a grid column. It shows the related objects of one row. */
export function RelatedList(props: RelatedListContainerProps): ReactElement {
    return <RelatedCell {...props} />;
}
