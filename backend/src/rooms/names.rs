//! Default room names: "Комната N" with the smallest N the creator's open rooms
//! don't use, so numbers start over once old rooms close.

use std::collections::HashSet;

const PREFIX: &str = "Комната ";

/// `taken` are the names of the creator's open rooms. The slug is the unique
/// handle, so a duplicate from a rename or a concurrent create is harmless.
pub fn numbered_name<'a>(taken: impl IntoIterator<Item = &'a str>) -> String {
    let used: HashSet<u32> = taken.into_iter().filter_map(|n| n.strip_prefix(PREFIX)?.parse().ok()).collect();
    let n = (1..).find(|n| !used.contains(n)).expect("a free number below u32::MAX");
    format!("{PREFIX}{n}")
}

#[cfg(test)]
mod tests {
    use super::numbered_name;

    #[test]
    fn starts_at_one() {
        assert_eq!(numbered_name([]), "Комната 1");
    }

    #[test]
    fn fills_the_smallest_gap() {
        assert_eq!(numbered_name(["Комната 1", "Комната 3"]), "Комната 2");
        assert_eq!(numbered_name(["Комната 2", "Комната 1"]), "Комната 3");
    }

    #[test]
    fn ignores_other_names() {
        assert_eq!(numbered_name(["Планёрка", "Комната", "Комната x", "комната 1"]), "Комната 1");
    }
}
