// Little emblems for the game modes. L lilac, C cream, D deep indigo, G grey.
const art = {
  chaos: ["......LL....", ".....LL.....", "....LLL.....", "...LLL......", "..LLLLLLC...", ".LLLLLLC....", "....LLC.....", "...LLC......", "...LC.......", "..LC........", "..C.........", "............"],
  gift: ["..CC...CC...", ".C..C.C..C..", "..CC.C.CC...", "LLLLLCLLLLL.", "LLLLLCLLLLL.", ".DDDDCDDDD..", ".DDDDCDDDD..", ".DDDDCDDDD..", ".CCCCCCCCC..", ".DDDDCDDDD..", ".DDDDCDDDD..", "............"],
  duo: [".LL......CC.", "LLLL....CCCC", "LLLL....CCCC", ".LL......CC.", "LLLL....CCCC", "LLLLL..CCCCC", "LL.LLGGCC.CC", "LL..LGGC..CC", ".L........C.", "............", "GGGGGGGGGGGG", "............"],
  battle: ["LL........CC", "LLL......CCC", ".LLL....CCC.", "..LLL..CCC..", "...LLLCCC...", "....LLCC....", "....CCLL....", "...CCCLLL...", "D.CCC..LLL.D", ".DCC....LLD.", ".DD......DD.", "D..D....D..D"],
  team: ["............", ".LL..CC..LL.", ".LL..CC..LL.", "LLLLCCCCLLLL", "LLLLCCCCLLLL", ".LL..CC..LL.", "............", ".GG..DD..GG.", ".GG..DD..GG.", "GGGGDDDDGGGG", "GGGGDDDDGGGG", ".GG..DD..GG."],
  solo: ["........CC..", "........CLL.", "........CLLL", "........CL..", "......DDDD..", "......DDDD..", "...LLLDDDD..", "...LLLDDDD..", "GGGLLLDDDD..", "GGGLLLDDDD..", "GGGLLLDDDD..", "............"],
  mix: ["...LLLLLLL..", "...L.....L..", "...L.....L..", ".LLL...LLL..", ".LLL...LLL..", "............", "CCCCCCCCC...", "............", "CCCCCCCCCCC.", "............", "CCCCCC......", "............"],
};
const ink = { L: "#a38af2", C: "#f1eef7", D: "#6a4bc0", G: "#b3adc2" };
export function PixelArt({ name }: { name: keyof typeof art }) {
  return (
    <svg className="pixel-art" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      {art[name].flatMap((row, y) =>
        [...row].map((c, x) => c !== "." && <rect key={x + "," + y} x={x} y={y} width="1" height="1" fill={ink[c as "L"]} />),
      )}
    </svg>
  );
}
