// Small line icons for the nodes in the graph, drawn on a 24x24 grid with
// round strokes, so they match the rounded shapes of the nodes.
export const icons = {
    // A folder: the files you see in your project.
    wd: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    // A clipboard with a list: what goes into the next commit.
    index: "M9 3h6v4H9z M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2 M9 12h6 M9 16h4",
    // A sheet of paper with text: content that Git stored.
    blob: "M6 3h8l4 4v14H6z M14 3v4h4 M9 12h6 M9 16h6",
    // An empty sheet of paper with a plus: a file that Git doesn't know yet.
    file: "M6 3h8l4 4v14H6z M14 3v4h4 M12 11v6 M9 14h6",
    // Boxes connected like a family tree: a directory in Git.
    tree: "M10 3h4v4h-4z M12 7v4 M6 11h12 M6 11v3 M18 11v3 M4 14h4v4H4z M16 14h4v4h-4z",
    // A fork in the road: a branch.
    branch: "M6 3v12 M18 3a3 3 0 1 0 0 6a3 3 0 1 0 0-6 M6 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6 M18 9a9 9 0 0 1-9 9",
    // A price tag: a tag.
    tag: "M3 12V4h8l9 9-8 8z M7.5 7.5h.01",
    // An arrow: HEAD points to where you are.
    head: "M5 12h14 M13 6l6 6-6 6",
    // A cloud: a branch on a remote.
    remote: "M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9z",
}
