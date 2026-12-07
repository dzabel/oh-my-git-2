import {
    Repository,
    GitNode,
    GitCommit,
    GitTree,
    GitBlob,
    GitRef,
    GitIndex,
    GitObject,
    WorkingDirectory,
    UnAddedFile,
} from "./repository"

import * as d3 from "d3"
import {icons} from "./icons.ts"

// How a node is drawn: its shape, size and colors.
type Shape = {
    kind: "circle" | "rect"
    w: number
    h: number
    fill: string
    stroke: string
    text: string
    dashed: boolean
    color: string // of arrows that start at this node
    icon: string // path of an icon left of the label, or ""
}

const LINK_COLOR = "#94a3b8"

// "refs/heads/main" is shown as "main", "refs/remotes/origin/main" as
// "origin/main".
function shortRefName(name: string): string {
    for (let prefix of ["refs/heads/", "refs/tags/", "refs/remotes/"]) {
        if (name.startsWith(prefix)) {
            return name.substring(prefix.length)
        }
    }
    return name
}

function displayLabel(d: GitNode): string {
    if (d instanceof GitRef) {
        return shortRefName(d.label)
    }
    return d.label
}

const ICON_SIZE = 16

function pill(
    label: string,
    icon: string,
    fill: string,
    stroke = fill,
    text = "white",
) {
    let shape: Shape = {
        kind: "rect",
        w: label.length * 9 + 26 + ICON_SIZE + 4,
        h: 30,
        fill,
        stroke,
        text,
        dashed: false,
        color: stroke,
        icon,
    }
    return shape
}

function nodeShape(d: GitNode): Shape {
    let label = displayLabel(d)
    if (d instanceof GitCommit) {
        return {
            kind: "circle",
            w: 40,
            h: 40,
            fill: "var(--commit)",
            stroke: "white",
            text: "white",
            dashed: false,
            color: LINK_COLOR,
            icon: "",
        }
    } else if (d instanceof GitRef) {
        if (d.id() === "HEAD") {
            return pill(label, icons.head, "var(--head)")
        } else if (d.id().startsWith("refs/tags/")) {
            return pill(label, icons.tag, "var(--tag)")
        } else if (d.id().startsWith("refs/remotes/")) {
            return pill(
                label,
                icons.remote,
                "white",
                "var(--remote)",
                "var(--remote)",
            )
        } else {
            return pill(label, icons.branch, "var(--branch)")
        }
    }
    let shape = pill(label, icons.blob, "var(--blob)")
    shape.color = LINK_COLOR
    if (d instanceof GitTree) {
        shape.fill = shape.stroke = "var(--tree)"
        shape.icon = icons.tree
    } else if (d instanceof GitIndex) {
        shape.fill = shape.stroke = "var(--index)"
        shape.icon = icons.index
    } else if (d instanceof WorkingDirectory) {
        shape.fill = shape.stroke = "var(--wd)"
        shape.icon = icons.wd
    } else if (d instanceof UnAddedFile || !(d instanceof GitBlob)) {
        // Files that Git doesn't know yet, and objects we couldn't read.
        shape.fill = "white"
        shape.stroke = "var(--blob)"
        shape.text = "var(--muted)"
        shape.dashed = true
        shape.icon = d instanceof UnAddedFile ? icons.file : ""
    }
    return shape
}

// Arrows that start at a ref have the color of the ref.
const markerColors: {[name: string]: string} = {
    default: LINK_COLOR,
    head: "var(--head)",
    tag: "var(--tag)",
    remote: "var(--remote)",
    branch: "var(--branch)",
}

function markerName(d: GitNode): string {
    if (!(d instanceof GitRef)) {
        return "default"
    } else if (d.id() === "HEAD") {
        return "head"
    } else if (d.id().startsWith("refs/tags/")) {
        return "tag"
    } else if (d.id().startsWith("refs/remotes/")) {
        return "remote"
    }
    return "branch"
}

// The point where a link from (x, y) reaches the border of node d, so the
// arrowhead sits at the border instead of below the node.
function borderPoint(d: any, x: number, y: number): [number, number] {
    let dx = x - d.x
    let dy = y - d.y
    let length = Math.hypot(dx, dy)
    if (length === 0) {
        return [d.x, d.y]
    }
    let shape: Shape = d.shape
    let distance = shape.w / 2
    if (shape.kind === "rect") {
        let tx = dx === 0 ? Infinity : shape.w / 2 / Math.abs(dx / length)
        let ty = dy === 0 ? Infinity : shape.h / 2 / Math.abs(dy / length)
        distance = Math.min(tx, ty)
    }
    distance = Math.min(distance + 3, length)
    return [d.x + (dx / length) * distance, d.y + (dy / length) * distance]
}

export class Graph {
    repo: Repository
    div: HTMLDivElement
    ufos: {[oid: string]: GitObject} = {}

    public options = {
        showTreesAndBlobs: false,
        showIndexAndWD: false,
    }

    simulation: d3.Simulation<
        d3.SimulationNodeDatum,
        d3.SimulationLinkDatum<d3.SimulationNodeDatum>
    >

    nodeGroup: d3.Selection<any, any, any, any>
    svg: any
    dragging = false
    // Every graph needs its own marker ids, there can be several on a page.
    markerPrefix = `arrowhead-${Math.random().toString(36).slice(2)}`
    linkGroup: d3.Selection<any, any, any, any>

    onClickNode = (_node: string) => {}

    // Shows the whole graph, centered: in its real size if it fits, smaller
    // if it doesn't. There's some room at the top for the repo name. While a
    // node is dragged, the view stays still. Uses the current size of the
    // panel, which changes with the window and the zoom (zoom.ts). The
    // shapes grow with the interface: at a base font size of 16px, they
    // have their real size.
    fitView() {
        let nodes: any[] = this.nodeGroup?.data() ?? []
        if (this.svg && nodes.length > 0 && !this.dragging) {
            let x0 = d3.min(nodes, (d) => d.x - d.shape.w / 2)! - 30
            let x1 = d3.max(nodes, (d) => d.x + d.shape.w / 2)! + 30
            let y0 = d3.min(nodes, (d) => d.y - d.shape.h / 2)! - 50
            let y1 = d3.max(nodes, (d) => d.y + d.shape.h / 2)! + 30
            let scale =
                parseFloat(
                    getComputedStyle(document.documentElement).fontSize,
                ) / 16 || 1
            let w = Math.max(this.div.clientWidth / scale, 300, x1 - x0)
            let h = Math.max(this.div.clientHeight / scale, 200, y1 - y0)
            let x = (x0 + x1 - w) / 2
            let y = (y0 + y1 - h) / 2
            this.svg.attr("viewBox", [x, y, w, h])
        }
    }

    constructor(repo: Repository, div: HTMLDivElement) {
        this.repo = repo
        this.div = div

        // Draw in the real size of the panel, so nodes and labels keep
        // their size instead of being scaled down.
        const width = Math.max(div.clientWidth, 300)
        const height = Math.max(div.clientHeight, 200)

        let ticked = () => {
            this.linkGroup
                .select("line")
                .attr("x1", (d) => d.source.x)
                .attr("y1", (d) => d.source.y)
                .attr(
                    "x2",
                    (d) => borderPoint(d.target, d.source.x, d.source.y)[0],
                )
                .attr(
                    "y2",
                    (d) => borderPoint(d.target, d.source.x, d.source.y)[1],
                )

            this.linkGroup.select("text").attr("transform", (d) => {
                let x = (d.source.x + d.target.x) / 2
                let y = (d.source.y + d.target.y) / 2
                return `translate(${x}, ${y})`
            })

            this.nodeGroup.attr("transform", (d) => {
                return `translate(${d.x}, ${d.y})`
            })

            this.fitView()
        }

        enum Direction {
            LEFT,
            RIGHT,
            UP,
            DOWN,
        }

        let links: {source: GitNode; target: GitNode; label?: string}[] = []
        let layoutLinkForce: any = function () {
            for (let link of links) {
                let f = 0.1
                let wantsToPoint: Direction | undefined
                if (link.source instanceof GitRef) {
                    wantsToPoint = Direction.DOWN
                }
                if (link.source instanceof GitCommit) {
                    if (link.target instanceof GitCommit) {
                        wantsToPoint = Direction.LEFT
                        f = 0.2
                    } else if (link.target instanceof GitTree) {
                        wantsToPoint = Direction.DOWN
                    }
                }
                if (
                    link.source instanceof WorkingDirectory ||
                    link.source instanceof GitIndex
                ) {
                    wantsToPoint = Direction.UP
                }
                if (link.source instanceof GitTree) {
                    wantsToPoint = Direction.DOWN
                }

                if (wantsToPoint === Direction.DOWN) {
                    let dy = link.target.y! - link.source.y!
                    if (dy < 50) {
                        let strength = -(dy - 50) * f
                        //link.source.y! -= strength
                        link.target.y! += strength
                    }
                    let dx = link.target.x! - link.source.x!
                    link.target.x! -= dx * f
                    //link.source.x! += dx * f
                }
                if (wantsToPoint === Direction.UP) {
                    let dy = link.target.y! - link.source.y!
                    if (dy > -50) {
                        let strength = (dy + 50) * f
                        //link.source.y! += strength
                        link.target.y! -= strength
                    }
                    let dx = link.target.x! - link.source.x!
                    link.target.x! -= dx * f
                    //link.source.x! += dx * f
                }
                if (wantsToPoint === Direction.RIGHT) {
                    let dx = link.target.x! - link.source.x!
                    if (dx < 50) {
                        let strength = -(dx - 50) * f
                        //link.source.x! -= strength
                        link.target.x! += strength
                    }
                    let dy = link.target.y! - link.source.y!
                    link.target.y! -= dy * f
                    //link.source.y! += dy * f
                }
                if (wantsToPoint === Direction.LEFT) {
                    let dx = link.target.x! - link.source.x!
                    if (dx > -50) {
                        let strength = (dx + 50) * f
                        //link.source.x! += strength
                        link.target.x! -= strength
                    }
                    let dy = link.target.y! - link.source.y!
                    link.target.y! -= dy * f
                    //link.source.y! += dy * f
                }
            }
        }
        layoutLinkForce.initialize = function (
            newLinks: {source: GitNode; target: GitNode; label?: string}[],
        ) {
            links = newLinks
        }

        let nodes: GitNode[] = []
        let layoutForce: any = function () {
            /*let bandWidth = 100
            let strength = 0.1
            for (let node of nodes) {
                let target_y = undefined
                let dx = 0
                if (node instanceof GitCommit) {
                    target_y = 0
                    for (let parent in (node as GitCommit).parents) {
                        let current_dx = parent.x! - node.x!
                        if (current_dx > 0) {
                            dx += current_dx
                        }
                    }
                } else if (node instanceof GitRef && node.id() == "HEAD") {
                    target_y = -2 * bandWidth
                } else if (node instanceof GitRef) {
                    target_y = -bandWidth
                }
                if (target_y !== undefined) {
                    node.y! += (target_y - node.y!) * strength
                }
            }*/
        }
        layoutForce.initialize = function (newNodes: GitNode[]) {
            nodes = newNodes
        }

        this.simulation = d3
            .forceSimulation()
            .force(
                "link",
                d3.forceLink().distance((d: any) => {
                    if (d.label !== undefined) {
                        return 150
                    } else {
                        return 100
                    }
                }),
            )
            .force("charge", d3.forceManyBody().strength(-200))
            .force("layoutForce", layoutForce)
            .force("layoutLinkForce", layoutLinkForce)
            .force(
                "center",
                d3.forceCenter(width / 2, height / 2).strength(0.2),
            )
            /*.force(
                "x",
                d3
                    .forceX(function (d) {
                        if (d instanceof GitCommit) {
                            return width * 0.4
                        } else if (d instanceof GitBlob) {
                            return width * 0.6
                        } else if (
                            d instanceof GitIndex ||
                            d instanceof WorkingDirectory
                        ) {
                            return width * 0.8
                        } else {
                            return 0
                        }
                    })
                    .strength(function (d) {
                        if (
                            d instanceof GitCommit ||
                            d instanceof GitBlob ||
                            d instanceof GitIndex ||
                            d instanceof WorkingDirectory
                        ) {
                            return 0.3
                        } else {
                            return 0
                        }
                    }),
            )*/
            .force("cx", d3.forceX(width / 2).strength(0.01))
            .force("cy", d3.forceY(height / 2).strength(0.01))
            /*.force(
                "commit-y",
                d3.forceY(height / 2).strength((d) => {
                    if (d instanceof GitCommit) {
                        return 1
                    } else {
                        return 0
                    }
                }),
            )
            .force(
                "ref-y",
                d3.forceY(height / 4).strength((d) => {
                    if (d instanceof GitRef) {
                        return 1
                    } else {
                        return 0
                    }
                }),
            )*/
            .on("tick", ticked)

        const svg = d3
            .create("svg")
            .attr("width", width)
            .attr("height", height)
            .attr("viewBox", [0, 0, width, height])
        this.svg = svg

        const g = svg.append("g")

        function zoomed(event: d3.D3ZoomEvent<SVGSVGElement, unknown>) {
            g.attr("transform", event.transform as any)
        }

        svg.call(
            d3
                .zoom()
                .extent([
                    [0, 0],
                    [width, height],
                ])
                .scaleExtent([1, 8])
                .on("zoom", zoomed) as any,
        )

        // Arrowheads, one for each color of arrow. The tip is at the end of
        // the line.
        let defs = svg.append("defs")
        for (let [name, color] of Object.entries(markerColors)) {
            defs.append("marker")
                .attr("id", `${this.markerPrefix}-${name}`)
                .attr("viewBox", [0, 0, 10, 10])
                .attr("refX", 9)
                .attr("refY", 5)
                .attr("markerUnits", "userSpaceOnUse")
                .attr("markerWidth", 12)
                .attr("markerHeight", 12)
                .attr("orient", "auto-start-reverse")
                .append("path")
                .attr("d", "M0,0 L10,5 L0,10 z")
                .style("fill", color)
        }

        this.linkGroup = g.append("g").selectAll()

        this.nodeGroup = g.append("g").selectAll()

        let svgNode = svg.node()
        if (svgNode !== null) {
            this.div.appendChild(svgNode)
        }
    }

    update(): void {
        //const old = new Map(this.nodeGroup.data().map((d) => [d.id(), d]))
        let nodes: GitNode[] = Object.values(this.repo.objects)

        if (!this.options.showTreesAndBlobs) {
            nodes = nodes.filter(
                (o: GitNode) => o instanceof GitCommit || o instanceof GitRef,
            )
        }

        /*this.nodes = this.nodes.map((d) =>
            Object.assign(old.get(d.id()) || {}, d),
        )*/
        nodes = nodes.concat(Object.values(this.repo.refs))
        if (this.options.showIndexAndWD) {
            nodes = nodes.concat(Object.values(this.repo.files))
            nodes.push(this.repo.index)
            nodes.push(this.repo.workingDirectory)
        }

        let links: {source: GitNode; target: GitNode; label?: string}[] = []

        let tryAddLink = (
            sourceID: string,
            targetID: string,
            label?: string,
        ): void => {
            let source = this.repo.resolve(sourceID)
            if (source === undefined) {
                throw new Error(
                    `Link source with id ${sourceID} not found in repo`,
                )
            }
            let target = this.repo.resolve(targetID)
            if (target === undefined) {
                //throw new Error(`Link target with id ${targetID} not found in repo`)
                let ufo = this.getOrCreateUFO(targetID)
                //let ufo = this.repo.resolve("HEAD")
                if (ufo !== undefined) {
                    nodes.push(ufo)
                    links.push({source, target: ufo, label})
                }
            } else {
                links.push({source, target, label})
            }
        }

        for (let node of nodes) {
            if (node instanceof GitCommit) {
                for (let parent of (node as GitCommit).parents) {
                    tryAddLink(node.id(), parent)
                }
                if (this.options.showTreesAndBlobs) {
                    tryAddLink(node.id(), (node as GitCommit).tree)
                }
            } else if (node instanceof GitRef) {
                let target = this.repo.resolve((node as GitRef).target)
                if (target !== undefined) {
                    tryAddLink(node.id(), (node as GitRef).target)
                }
            }
            if (this.options.showTreesAndBlobs) {
                if (node instanceof GitTree) {
                    for (let entry of (node as GitTree).entries) {
                        tryAddLink(node.id(), entry.oid, entry.name)
                    }
                }
            }
        }

        if (this.options.showIndexAndWD) {
            for (let entry of this.repo.index.entries) {
                tryAddLink(
                    this.repo.index.id(),
                    entry.oid,
                    entry.name + (entry.stage > 0 ? ` (${entry.stage})` : ""),
                )
            }

            for (let entry of this.repo.workingDirectory.entries) {
                tryAddLink(
                    this.repo.workingDirectory.id(),
                    entry.oid || entry.name,
                    entry.name,
                )
            }
        }

        this.simulation.nodes(nodes).alphaTarget(0.3)

        //links = links.map((d) => Object.assign({}, d))

        let linkForce: any = this.simulation.force("link")
        linkForce.links(links)

        for (let node of nodes) {
            ;(node as any).shape = nodeShape(node)
        }

        let layoutForce: any = this.simulation.force("layoutForce")
        layoutForce.initialize(nodes)

        let layoutLinkForce: any = this.simulation.force("layoutLinkForce")
        layoutLinkForce.initialize(links)

        this.nodeGroup = this.nodeGroup
            .data(nodes, (d) => d.id())
            .join(
                (enter) => {
                    let g = enter.append("g").style("cursor", "pointer")

                    g.each(function (d: any) {
                        let shape: Shape = d.shape
                        let node = d3.select(this)
                        let el: d3.Selection<any, unknown, null, undefined>
                        if (shape.kind === "circle") {
                            el = node.append("circle").attr("r", shape.w / 2)
                        } else {
                            el = node
                                .append("rect")
                                .attr("x", -shape.w / 2)
                                .attr("y", -shape.h / 2)
                                .attr("width", shape.w)
                                .attr("height", shape.h)
                                .attr("rx", shape.h / 2)
                        }
                        el.attr("class", "shape")
                            .style("fill", shape.fill)
                            .style("stroke", shape.stroke)
                            .style("stroke-width", 2)
                        if (shape.dashed) {
                            el.style("stroke-dasharray", "4 3")
                        }
                        if (shape.icon !== "") {
                            // The icon sits left of the label.
                            let x = -shape.w / 2 + 11
                            node.append("path")
                                .attr("class", "icon")
                                .attr("d", shape.icon)
                                .attr(
                                    "transform",
                                    `translate(${x}, ${-ICON_SIZE / 2}) scale(${ICON_SIZE / 24})`,
                                )
                                .style("fill", "none")
                                .style("stroke", shape.text)
                                .style("stroke-width", 2.2)
                                .style("stroke-linecap", "round")
                                .style("stroke-linejoin", "round")
                        }
                    })

                    g.on("mouseover", function (_, __) {
                        d3.select(this)
                            .filter((d: any) => d.tooltip !== "")
                            .select(".tooltip")
                            .style("visibility", "visible")
                    }).on("mouseout", function (_, __) {
                        d3.select(this)
                            .select(".tooltip")
                            .style("visibility", "hidden")
                    })

                    g.on("click", (_, d) => {
                        this.onClickNode(d.id())
                    })

                    g.append("text")
                        .attr("class", "label")
                        .attr("x", (d: any) =>
                            d.shape.icon !== "" ? (ICON_SIZE + 4) / 2 : 0,
                        )
                        .attr("text-anchor", "middle")
                        .attr("dominant-baseline", "central")
                        .style("fill", (d: any) => d.shape.text)
                        .style("font-size", (d) =>
                            d instanceof GitCommit ? "13px" : "15px",
                        )
                        .text((d) => displayLabel(d))

                    let tooltip = g
                        .append("g")
                        .attr("class", "tooltip")
                        .attr(
                            "transform",
                            (d: any) =>
                                `translate(${-d.shape.w / 2}, ${d.shape.h / 2 + 6})`,
                        )
                        .style("visibility", "hidden")

                    tooltip
                        .append("foreignObject")
                        .attr("width", 600)
                        .attr("height", 1000)
                        .append("xhtml:p")
                        .text((d) => {
                            return d.tooltip
                        })
                        .attr("class", "tooltip-text")

                    return g
                },
                (update) => {
                    update.select("text.label").text((d) => displayLabel(d))
                    update.select("title").text((d) => d.tooltip)
                    update.select(".tooltip p").text((d) => d.tooltip)
                    return update
                },
                (exit) => {
                    exit.remove()
                    return exit
                },
            )

        this.linkGroup = this.linkGroup.data(links).join(
            (enter) => {
                let g = enter.append("g")

                g.append("line")
                    .style("stroke", (d: any) => d.source.shape.color)
                    .attr("stroke-width", 2.5)
                    .attr(
                        "marker-end",
                        (d: any) =>
                            `url(#${this.markerPrefix}-${markerName(d.source)})`,
                    )

                g.filter((d: any) => d.label !== undefined)
                    .append("text")
                    .attr("text-anchor", "middle")
                    .attr("dominant-baseline", "middle")
                    .attr("class", "link-label")
                    .text((d: any) => d.label)

                return g
            },
            (update) => {
                update.select("text").text((d: any) => d.label)
                return update
            },
        )

        this.nodeGroup.call(
            d3
                .drag()
                .on("start", (event) => {
                    this.dragging = true
                    //if (!event.active)
                    //    this.simulation.alphaTarget(0.3).restart()
                    event.subject.fx = event.subject.x
                    event.subject.fy = event.subject.y
                })
                .on("drag", (event) => {
                    event.subject.fx = event.x
                    event.subject.fy = event.y
                })
                .on("end", (event) => {
                    this.dragging = false
                    //if (!event.active) this.simulation.alphaTarget(0)
                    event.subject.fx = null
                    event.subject.fy = null
                }),
        )

        this.simulation.alpha(0.3).restart()
    }

    getOrCreateUFO(oid: string): GitObject {
        let ufo = this.ufos[oid]
        if (ufo === undefined) {
            ufo = new GitObject(oid)
            ufo.label = oid.substring(0, 4)
            this.ufos[oid] = ufo
        }
        return ufo
    }
}
