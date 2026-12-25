#!/usr/bin/env python3
"""Blender 脚本：参数化生成太和殿教学简模并导出 taihe.glb。

用途：为「故宫数字研学游前课」提供可选的 GLB 模型（运行时 V0.1 使用 Three.js 几何建模，
本脚本产出的模型可在后续版本中替换/叠加）。尺寸口径与 js/three/scene.js 保持一致：
地面 y=0，台面 8.13，含台基通高约 35.05；教学示意，非测绘复原。

使用：
    blender -b -P tools/build_taihe.py -- --out assets/models/taihe.glb

分组（与资料包建议一致）：base / columns / brackets / eavesLower / eavesUpper / ridge / beasts

状态：V0.1 开发机未安装 Blender，本脚本未经实际运行验证；首次运行请在 Blender 4.x 中执行并核对导出结果。
"""
import argparse
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector

DIM = {
    "Y0": 8.13,
    "BODY": (60.0, 36.0, 11.5),        # w, d, h
    "LOWER_EAVE_Y": 19.63,
    "UPPER": (54.0, 32.0, 21.5, 27.0),  # w, d, y0, y1
    "ROOF_UP": (64.0, 42.0, 30.0, 7.2),  # W, D, L, h
    "ROOF_LO": (76.0, 54.0, 40.0, 3.6),
    "LIFT": 0.9,
    "PLATFORM": (36.0, -170.0, 104.0, 2.71, 3),  # southZ, northZ, baseW, tierH, tiers
}

COLORS = {
    "roof": (0.886, 0.690, 0.290, 1), "ridge": (0.690, 0.498, 0.165, 1),
    "red": (0.659, 0.196, 0.165, 1), "wall": (0.494, 0.141, 0.125, 1),
    "stone": (0.914, 0.886, 0.827, 1), "dou": (0.247, 0.435, 0.400, 1),
    "gong": (0.204, 0.361, 0.478, 1), "gold": (0.788, 0.565, 0.180, 1),
}


def material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    r, g, b, a = COLORS[name]
    bsdf.inputs["Base Color"].default_value = (r, g, b, a)
    bsdf.inputs["Roughness"].default_value = 0.6
    return m


def group(name):
    g = bpy.data.collections.get(name)
    if not g:
        g = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(g)
    return g


def link(obj, gname):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    group(gname).objects.link(obj)
    return obj


def cube(gname, mat, size, loc, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = (size[0], size[1], size[2])
    o.data.materials.append(material(mat))
    return link(o, gname)


def cylinder(gname, mat, r, h, loc):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=14, location=loc)
    o = bpy.context.object
    o.data.materials.append(material(mat))
    return link(o, gname)


def hip_roof(gname, W, D, L, h, lift, y, ridge=True):
    """庑殿顶：与 scene.js 相同的顶点/面定义。"""
    hw, hd, hl = W / 2, D / 2, L / 2
    verts = [(-hw, lift, hd), (0, 0, hd), (hw, lift, hd), (hw, lift, -hd), (0, 0, -hd), (-hw, lift, -hd),
             (-hl, h, 0), (0, h, 0), (hl, h, 0), (-hw, 0, 0), (hw, 0, 0)]
    faces = [(0, 1, 7, 6), (1, 2, 8, 7), (5, 4, 7, 8), (4, 3, 6, 7), (2, 10, 8), (10, 3, 8), (0, 6, 9), (9, 6, 5)]
    mesh = bpy.data.meshes.new("roof")
    mesh.from_pydata([(v[0], v[1] + y, v[2]) for v in verts], [], faces)
    mesh.update()
    o = bpy.data.objects.new("roof", mesh)
    o.data.materials.append(material("roof"))
    bpy.context.scene.collection.objects.link(o)
    link(o, gname)
    if ridge and L > 1:
        cube(gname, "ridge", (L + 1.2, 1.1, 1.4), (0, h + 0.5 + y, 0))
        for s in (-1, 1):
            cube(gname, "ridge", (1.6, 3.0, 1.6), (s * (hl + 0.6), h + 1.8 + y, 0))
            cube(gname, "ridge", (1.2, 1.4, 1.2), (s * (hl + 1.2), h + 3.2 + y, 0))
    corners = [(-hw, hd), (hw, hd), (hw, -hd), (-hw, -hd)]
    ends = [(-hl, 1), (hl, 1), (hl, -1), (-hl, -1)]
    for (x, z), (rx, _) in zip(corners, ends):
        p1, p2 = Vector((rx, h + y, 0)), Vector((x, lift + y, z))
        mid = (p1 + p2) / 2
        o = cube(gname, "ridge", (0.7, 0.6, (p2 - p1).length), mid)
        o.rotation_euler = (p2 - p1).to_track_quat('Z', 'Y').to_euler()
    return (Vector((hl, h + y, 0)), Vector((hw, lift + y, hd)))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="assets/models/taihe.glb")
    args = ap.parse_args(argv)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    Y0 = DIM["Y0"]
    bw, bd, bh = DIM["BODY"]
    uw, ud, uy0, uy1 = DIM["UPPER"]
    sz, nz, base_w, tier_h, tiers = DIM["PLATFORM"]

    # 三台
    for k in range(tiers):
        w = base_w - 8 * k
        z0, z1 = sz - 4 * k, nz + 4 * k
        cube("base", "stone", (w, tier_h, z0 - z1), (0, k * tier_h + tier_h / 2, (z0 + z1) / 2))
    cube("base", "stone", (4, 0.5, math.hypot(14.3, Y0)), (0, Y0 / 2 + 0.1, sz + 14.3 / 2), rot=(-math.atan2(Y0, 14.3), 0, 0))

    # 下层殿身与柱列
    cube("columns", "wall", (bw - 2, bh, bd - 2), (0, Y0 + bh / 2, 0))
    for i in range(12):
        x = -(bw / 2 - 2) + (bw - 4) * i / 11
        cylinder("columns", "red", 0.62, bh, (x, Y0 + bh / 2, bd / 2 + 0.4))
        cylinder("columns", "red", 0.62, bh, (x, Y0 + bh / 2, -bd / 2 - 0.4))
    # 斗栱带（简化为交错的方块/横木）
    def band(gname, w, d, y, spacing=2.6):
        nx, nz = max(1, round(w / spacing)), max(1, round(d / spacing))
        pts = [(-w / 2 + w / nx * i, d / 2) for i in range(nx + 1)] + [(-w / 2 + w / nx * i, -d / 2) for i in range(nx + 1)]
        pts += [(-w / 2, -d / 2 + d / nz * j) for j in range(1, nz)] + [(w / 2, -d / 2 + d / nz * j) for j in range(1, nz)]
        for x, z in pts:
            for layer in range(3):
                yy = y + layer * 0.62
                cube(gname, "dou", (0.9, 0.5, 0.9), (x, yy + 0.25, z))
                cube(gname, "gong", (2.4 * (1 + layer * 0.35), 0.32, 0.5), (x, yy + 0.62, z))
                cube(gname, "gong", (0.5, 0.32, 2.4 * (1 + layer * 0.35)), (x, yy + 0.62, z))
    band("brackets", bw, bd, DIM["LOWER_EAVE_Y"] - 2.0)
    hip_roof("eavesLower", *DIM["ROOF_LO"], DIM["LIFT"], DIM["LOWER_EAVE_Y"], ridge=False)
    # 上层
    cube("columns", "wall", (uw, uy1 - uy0, ud), (0, (uy0 + uy1) / 2, 0))
    for i in range(10):
        x = -(uw / 2 - 2) + (uw - 4) * i / 9
        cylinder("columns", "red", 0.5, uy1 - uy0 - 0.3, (x, (uy0 + uy1) / 2, ud / 2 + 0.35))
        cylinder("columns", "red", 0.5, uy1 - uy0 - 0.3, (x, (uy0 + uy1) / 2, -ud / 2 - 0.35))
    band("brackets", uw + 1, ud + 1, uy1 - 1.7, 2.4)
    ridge_end, corner = hip_roof("eavesUpper", *DIM["ROOF_UP"], DIM["LIFT"], uy1)
    # 檐角走兽：骑凤仙人 + 十个剪影（数量示意）
    for i in range(11):
        p = ridge_end.lerp(corner, 0.12 + i * 0.076)
        cube("beasts", "gold", (0.42, 0.5, 0.36), (p.x, p.y + 0.75, p.z))

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=args.out, export_format="GLB", export_yup=True)
    print("exported", args.out, os.path.getsize(args.out), "bytes")


if __name__ == "__main__":
    main()
