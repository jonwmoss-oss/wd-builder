using System.Collections;
using System.Reflection;
using System.Reflection.Emit;
using System.Text.Json;

if (args.Length != 1)
    throw new ArgumentException("Provide the directory containing the extracted game assemblies and tables.");

var directory = Path.GetFullPath(args[0]);
var logAssembly = AssemblyBuilder.DefineDynamicAssembly(new AssemblyName("Log"), AssemblyBuilderAccess.Run);
var logType = logAssembly.DefineDynamicModule("Log").DefineType("HLog",
    TypeAttributes.Public | TypeAttributes.Abstract | TypeAttributes.Sealed);
var logError = logType.DefineMethod("LogError", MethodAttributes.Public | MethodAttributes.Static,
    typeof(void), new[] { typeof(string) });
var il = logError.GetILGenerator();
il.Emit(OpCodes.Call, typeof(Console).GetProperty("Error")!.GetMethod!);
il.Emit(OpCodes.Ldarg_0);
il.Emit(OpCodes.Callvirt, typeof(TextWriter).GetMethod("WriteLine", new[] { typeof(string) })!);
il.Emit(OpCodes.Ret);
logType.CreateType();

AppDomain.CurrentDomain.AssemblyResolve += (_, request) =>
{
    var name = new AssemblyName(request.Name).Name;
    if (name == "Log") return logAssembly;
    var path = Path.Combine(directory, name + ".dll.dll");
    return File.Exists(path) ? Assembly.LoadFrom(path) : null;
};

var framework = Assembly.LoadFrom(Path.Combine(directory, "FrameworkBattleRuntime.dll.dll"));
var battle = Assembly.LoadFrom(Path.Combine(directory, "HotFixBattle.dll.dll"));
Type GameType(string name) => battle.GetType(name, throwOnError: true)!;
object Create(Type type) => Activator.CreateInstance(type)!;

var managerType = GameType("LocalModels.LocalModelManager");
var manager = Create(managerType);
managerType.GetMethod("InitialiseLocalModels")!.Invoke(manager, null);
foreach (var name in new[] { "Attribute_attribute", "Skill_Bullet", "Skill_Buff", "Skill_BulletComponent" })
{
    var model = managerType.GetMethod($"Get{name}ModelInstance")!.Invoke(manager, null)!;
    model.GetType().GetMethod("Initialise")!.Invoke(model,
        new object[] { name, File.ReadAllBytes(Path.Combine(directory, name + ".bytes")) });
    var rows = (ICollection)model.GetType().GetMethod("GetAllElements")!.Invoke(model, null)!;
    if (rows.Count == 0) throw new InvalidOperationException($"Failed to load game table {name}.");
}
var table = GameType("HotFix.Battle.BattleTable");
table.GetMethod("SetITableManager")!.Invoke(table.GetProperty("Instance")!.GetValue(null), new[] { manager });

var groupType = GameType("HotFix.Battle.RoleAttributeGroup");
var roleType = GameType("HotFix.Battle.EntityRole");
var roleBaseType = GameType("HotFix.Battle.EntityRoleBase");
var configType = GameType("LocalModels.Bean.GameMember_Role");
var fpType = framework.GetType("Server.FP", throwOnError: true)!;
var fromRaw = fpType.GetMethod("FromRaw")!;
var randomType = framework.GetType("Server.FPRandom", throwOnError: true)!;
var logicType = GameType("HotFix.Battle.RoleLogic");
var battleManagerType = GameType("HotFix.Battle.BattleLogicMgr");
var bulletType = GameType("HotFix.Battle.EntityBullet");
var bulletAttrsType = GameType("HotFix.Battle.BulletAttributeGroup");
var damageType = GameType("HotFix.Battle.DamageCountLogic");

object FixedPercent(int value) => fromRaw.Invoke(null, new object[] { (long)value * 65536 / 10000 })!;
object MakeRole(Dictionary<int, int> attributes, int profession, int kind,
    Dictionary<int, int>? growth = null, int level = 1, int coefficient = 10000)
{
    var role = Create(roleType);
    var group = Create(groupType);
    var values = (IDictionary)groupType.GetField("AttributeMap")!.GetValue(group)!;
    foreach (var (id, value) in attributes)
    {
        if (!values.Contains(id)) throw new ArgumentException($"Unknown attribute ID {id}.");
        values[id] = value;
    }
    if (level < 1) throw new ArgumentOutOfRangeException(nameof(level));
    if (growth is { Count: > 0 })
    {
        var rate = fpType.GetMethod("op_Multiply", new[] { typeof(int), fpType })!
            .Invoke(null, new[] { (object)(level - 1), FixedPercent(coefficient) })!;
        var pairs = growth.Select(entry => new[] { entry.Key, entry.Value }).ToArray();
        groupType.GetMethod("Add", new[] { typeof(int[][]), fpType })!.Invoke(group, new object[] { pairs, rate });
    }
    roleBaseType.GetField("RoleAtt", BindingFlags.Instance | BindingFlags.NonPublic)!.SetValue(role, group);
    var config = Create(configType);
    configType.GetProperty("Profession")!.SetValue(config, profession);
    configType.GetProperty("roleType")!.SetValue(config, kind);
    roleType.GetField("RoleConfig")!.SetValue(role, config);
    return role;
}

var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
string? line;
while ((line = Console.ReadLine()) != null)
{
    var input = JsonSerializer.Deserialize<ReferenceCase>(line, json)
        ?? throw new ArgumentException("A JSON case is required.");
    var attacker = MakeRole(input.Attacker, input.Profession, 2,
        input.LevelGrowth, input.CharacterLevel, input.GrowthCoefficient);
    var target = MakeRole(input.Target, input.TargetProfession, input.TargetType);
    roleType.GetProperty("Camp")!.SetValue(target, 1);
    var battleManager = Create(battleManagerType);
    battleManagerType.GetField("MyCamp")!.SetValue(battleManager, Create(GameType("HotFix.Battle.PlayerCampData")));
    var rng = randomType.GetMethod("New", new[] { typeof(int) })!.Invoke(null, new object[] { input.Seed });
    battleManagerType.GetField("RandomInstance")!.SetValue(battleManager, rng);

    var projectile = managerType.GetMethod("GetSkill_Bullet")!.Invoke(manager, new object[] { input.Projectile })
        ?? throw new ArgumentException($"Unknown projectile ID {input.Projectile}.");
    if ((int)projectile.GetType().GetProperty("DamageType")!.GetValue(projectile)! != 1)
        throw new ArgumentException("Only normal-damage projectiles are supported by this reference.");
    var bullet = Create(bulletType);
    bulletType.GetMethod("Init")!.Invoke(bullet, new object[] { input.Projectile, 1 });
    bulletType.GetField("SourceEntity")!.SetValue(bullet, attacker);
    var bulletAttrs = Create(bulletAttrsType);
    bulletAttrsType.GetMethod("Init")!.Invoke(bulletAttrs, new[] { projectile });
    if (input.Coefficient is int coefficient)
        bulletAttrsType.GetField("ApScale", BindingFlags.Instance | BindingFlags.NonPublic)!
            .SetValue(bulletAttrs, FixedPercent(coefficient));
    if (input.ProjectileCritBonus is int bonus)
        bulletAttrsType.GetField("CritEnh")!.SetValue(bulletAttrs, FixedPercent(bonus));
    bulletType.GetField("BulletAtt")!.SetValue(bullet, bulletAttrs);
    bulletType.GetField("BulletType")!.SetValue(bullet, Enum.ToObject(GameType("HotFix.Battle.BulletType"), input.BulletType));

    var damage = damageType.GetMethod("CountDamage")!.Invoke(null, new[] { battleManager, bullet, target, (object)1 })!;
    var result = new
    {
        attack = logicType.GetMethod("GetAllAtk")!.Invoke(null, new[] { attacker }),
        defense = logicType.GetMethod("GetAllDef")!.Invoke(null, new[] { target }),
        damage = damage.GetType().GetField("DamageNum")!.GetValue(damage),
        crit = damage.GetType().GetField("Crit")!.GetValue(damage),
        destroy = damage.GetType().GetField("Destroy")!.GetValue(damage)
    };
    Console.WriteLine(JsonSerializer.Serialize(result, json));
}

sealed class ReferenceCase
{
    public Dictionary<int, int> Attacker { get; set; } = new();
    public Dictionary<int, int> Target { get; set; } = new();
    public int Profession { get; set; } = 12;
    public int TargetProfession { get; set; } = 12;
    public int TargetType { get; set; } = 5;
    public Dictionary<int, int> LevelGrowth { get; set; } = new();
    public int CharacterLevel { get; set; } = 1;
    public int GrowthCoefficient { get; set; } = 10000;
    public int Projectile { get; set; } = 3001;
    public int BulletType { get; set; } = 1;
    public int? Coefficient { get; set; }
    public int? ProjectileCritBonus { get; set; }
    public int Seed { get; set; } = 1;
}
