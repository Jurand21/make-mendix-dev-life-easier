import * as filterBuilders from "mendix/filters/builders";
import { ReactElement } from "react";
import { RelatedListLoaderContainerProps } from "../typings/RelatedListLoaderProps";
import { LoaderController } from "./components/LoaderController";

export function RelatedListLoader(props: RelatedListLoaderContainerProps): ReactElement | null {
    return <LoaderController {...props} builders={filterBuilders} />;
}
