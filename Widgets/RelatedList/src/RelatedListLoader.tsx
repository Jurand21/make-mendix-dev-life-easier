import * as filterBuilders from "mendix/filters/builders";
import { ReactElement } from "react";
import { RelatedListLoaderContainerProps } from "../typings/RelatedListLoaderProps";
import { LoaderController } from "./components/LoaderController";

/** The loader widget. It loads the related objects of all grid rows together, not row by row, and shows nothing itself. */
export function RelatedListLoader(props: RelatedListLoaderContainerProps): ReactElement | null {
    return <LoaderController {...props} builders={filterBuilders} />;
}
